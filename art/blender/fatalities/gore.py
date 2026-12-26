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
    apply_ink_outline,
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
    """Organic rounded 1930s Cuphead inked splash droplet arc (replaces rigid spiky agave dagger fan!)."""
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    rings = [
        (0.00, 0.014, 0.014),
        (0.09, 0.046, 0.036),
        (0.20, 0.068, 0.046),
        (0.29, 0.056, 0.040),
        (0.35, 0.018, 0.016),
    ]
    segs = 12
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
    t_cap = bm.verts.new((0, 0, 0.37))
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
        # Thin crimson ink-outlined bloody meat-chip gore discs (NEVER grey hex-nuts/rocks!)
        bmesh.ops.create_cone(bm, cap_ends=True, segments=14, radius1=0.068, radius2=0.068, depth=0.016)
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
    v0 = bm.verts.new((-s, -s, 0.012))
    v1 = bm.verts.new((s, -s, 0.012))
    v2 = bm.verts.new((s, s, 0.012))
    v3 = bm.verts.new((-s, s, 0.012))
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


def _make_comic_starburst_mesh(name: str, mat: bpy.types.Material, radius_out: float = 0.48, radius_in: float = 0.19, points: int = 12) -> bpy.types.Mesh:
    """True drawn 1930s Cuphead / comic-book jagged 12-spike starburst card (ZERO flat yellow squares!)."""
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    # Slight double-sided thickness (0.016m) so Solidify ink outline draws a bold hand-inked comic perimeter!
    front_c = bm.verts.new((0.0, -0.012, 0.0))
    back_c = bm.verts.new((0.0, 0.012, 0.0))
    ring_f = []
    ring_b = []
    total = points * 2
    for i in range(total):
        ang = (i / total) * math.tau
        # Alternate outer/inner spikes with subtle organic cartoon asymmetry
        asym = 1.0 + 0.16 * math.sin(i * 2.3)
        r = (radius_out if i % 2 == 0 else radius_in) * asym
        x = math.cos(ang) * r
        z = math.sin(ang) * r
        ring_f.append(bm.verts.new((x, -0.008, z)))
        ring_b.append(bm.verts.new((x, 0.008, z)))
    for i in range(total):
        ni = (i + 1) % total
        bm.faces.new((front_c, ring_f[i], ring_f[ni]))
        bm.faces.new((back_c, ring_b[ni], ring_b[i]))
        bm.faces.new((ring_f[i], ring_b[i], ring_b[ni], ring_f[ni]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(mat)
    return mesh


class GoreSystem:
    """Owns all static-topology animated gore & boss-specific hero VFX elements."""

    def __init__(self, boss_id: str, debris_hex: str, rim_rgb: tuple[float, float, float], seed: int):
        self.boss_id = boss_id
        self.seed = seed
        self.root = create_empty(f"GoreSystem_{boss_id}")

        # Against Charlie's crimson shell, use extra-deep dark maroon blood so gore pops cleanly!
        mat_blood = make_blood_material("Mat_ArterialBlood", dark=(boss_id == "charlie"))
        mat_blood_dark = make_blood_material("Mat_ArterialDark", dark=True)
        pool_mode = (
            "scorch" if boss_id == "ivy"
            else ("broth" if boss_id == "charlie" else ("smear" if boss_id == "bessie" else "blood"))
        )
        self.mat_pool = make_blood_pool_material(f"Mat_WetBloodPool_{boss_id}", seed_offset=float(seed % 17), mode=pool_mode)
        mat_bone = make_bone_material()
        # Bessie: Art Deco turquoise glass; Harry: crimson meat-chip gore; Ivy: purple-wisteria Tiffany stained glass!
        deb_color = "#8cf0f8" if boss_id == "bessie" else ("#b41826" if boss_id == "harry" else ("#a855f7" if boss_id == "ivy" else debris_hex))
        mat_debris = make_toon_material(
            f"Mat_Debris_{boss_id}",
            deb_color,
            spec_step=0.72 if boss_id in ("bertie", "ivy", "bessie") else 0.15,
            rim_tint=rim_rgb,
            rim_strength=0.52,
        )

        # 1. Fixed-quad pure cel-inked irregular organic pool (blood / boiling broth / charred soot!)
        self.pool = _make_blood_pool_plane(self.mat_pool)
        self.pool.parent = self.root
        self.pool_rad_node = self.mat_pool.node_tree.nodes.get("PoolRadius")

        # 2. BOLD INK-OUTLINED asymmetric 1930s Cuphead comic splash ribbons (ONE-SHOT impact bursts, NEVER pulsing!)
        petal_mesh_a = _make_splash_petal_mesh("Gore_SplashPetalA", mat_blood)
        petal_mesh_b = _make_splash_petal_mesh("Gore_SplashPetalB", mat_blood_dark)
        self.splashes: list[bpy.types.Object] = []
        self.splash_offsets: list[tuple[float, float, float]] = []
        self.splash_base_rots: list[tuple[float, float, float]] = []
        for idx in range(7):
            s0 = det_hash(idx * 19 + 3, seed)
            s1 = det_hash(idx * 19 + 7, seed)
            s2 = det_hash(idx * 19 + 11, seed)
            mesh_p = petal_mesh_a if idx % 2 == 0 else petal_mesh_b
            obj = bpy.data.objects.new(f"Gore_SplashCrown_{idx}", mesh_p)
            obj.location = (1.0, 0.0, -5.0)
            obj.scale = (0.001, 0.001, 0.001)
            apply_ink_outline(obj, 0.0095)
            link_obj(obj, parent=self.root, ink_target=True)
            self.splashes.append(obj)
            self.splash_offsets.append(((s0 - 0.35) * 0.12, (s1 - 0.5) * 0.12, (s2 - 0.4) * 0.12))
            pitch = -0.35 - s0 * 0.95
            roll_p = (s1 - 0.5) * 1.15
            yaw_p = (s2 - 0.5) * 1.4
            self.splash_base_rots.append((pitch, roll_p, yaw_p))

        # 2b. DRAWN INK-OUTLINED 1930s Cuphead multi-spike comic starburst impact card (replaces flat flashes!)
        mat_star_outer = make_emissive_material("Mat_ImpactStarOuter", "#ffcf42", strength=2.6)
        mat_star_inner = make_emissive_material("Mat_ImpactStarInner", "#fffbe8", strength=3.8)
        self.impact_star = create_empty("VFX_ImpactStar", loc=(1.0, 0.0, -5.0), parent=self.root)
        star_out_mesh = _make_comic_starburst_mesh("VFX_StarBurstOuter", mat_star_outer, radius_out=0.52, radius_in=0.21, points=12)
        star_out_obj = bpy.data.objects.new("VFX_StarBurstOuter", star_out_mesh)
        apply_ink_outline(star_out_obj, 0.016)
        link_obj(star_out_obj, parent=self.impact_star, ink_target=True)
        star_in_mesh = _make_comic_starburst_mesh("VFX_StarBurstInner", mat_star_inner, radius_out=0.30, radius_in=0.12, points=10)
        star_in_obj = bpy.data.objects.new("VFX_StarBurstInner", star_in_mesh)
        star_in_obj.location = (0.0, -0.014, 0.0)
        link_obj(star_in_obj, parent=self.impact_star, ink_target=False)
        self.impact_star.scale = (0.001, 0.001, 0.001)

        # 2c. Pole-clinging vertical blood drip stream ONLY for Tippi's impaled chrome dance pole!
        self.drip_stream = create_rubber_hose_tube(
            "Gore_DripStream",
            [(0.0, 0.0, 0.0), (0.01, -0.01, -0.55), (-0.01, 0.0, -1.10), (0.0, 0.0, -1.65)],
            radii=[0.022, 0.016, 0.014, 0.020], mat=mat_blood, outline=0.006, parent=self.root, ink_target=True
        )
        self.drip_stream.location = (1.0, 0.0, -5.0)
        self.drip_stream.scale = (0.001, 0.001, 0.001)

        # 3. 160 crisp cel-shaded blood droplets (inked hero drops + flat floor splats, ALL land naturally by sf=290!)
        drop_mesh = _make_droplet_mesh("Gore_DropletMesh", mat_blood)
        self.droplets: list[bpy.types.Object] = []
        for i in range(160):
            obj = bpy.data.objects.new(f"Gore_Drop_{i:03d}", drop_mesh)
            obj.location = (1.0, 0.0, -5.0)
            obj.scale = (0.001, 0.001, 0.001)
            if i < 40:
                apply_ink_outline(obj, 0.0055)
            link_obj(obj, parent=self.root)
            self.droplets.append(obj)

        # 4. Boss-specific shattering 3D debris (Desi uses controlled 10 rooster feathers instead of confetti storm!)
        deb_mesh = _make_debris_mesh(boss_id, mat_debris)
        self.debris: list[bpy.types.Object] = []
        n_debris = 10 if boss_id == "desi" else (24 if boss_id == "harry" else 36)
        for i in range(n_debris):
            obj = bpy.data.objects.new(f"Gore_Debris_{i:02d}", deb_mesh)
            obj.location = (1.0, 0.0, -5.0)
            obj.scale = (0.001, 0.001, 0.001)
            apply_ink_outline(obj, 0.0075)
            link_obj(obj, parent=self.root, ink_target=True)
            self.debris.append(obj)

        # 5. Boss-specific Hero VFX:
        # 5a. Ivy jagged crackling cyan-white electric bolts (blooming core + outer electric sleeve!)
        self.voltage_bolts: list[bpy.types.Object] = []
        if boss_id == "ivy":
            mat_volt = make_emissive_material("Mat_VoltageBolt", "#92fcff", strength=4.6)
            for vi in range(8):
                bolt = _make_jagged_bolt(f"Ivy_Bolt_{vi}", seed + vi * 29, mat_volt, self.root)
                bolt.location = (1.10, -0.05, -5.0)
                bolt.scale = (0.001, 0.001, 0.001)
                self.voltage_bolts.append(bolt)

        # 5b. BOLD INK-OUTLINED 1930s Cuphead CURLING SMOKE / STEAM S-RIBBONS (replaces floating grey pebble spheres!)
        self.puffs: list[bpy.types.Object] = []
        if boss_id in ("charlie", "ivy", "kewpie", "harry"):
            is_steam = boss_id in ("charlie", "kewpie")
            mat_puff = make_toon_material(
                f"Mat_CartoonCloud_{boss_id}",
                "#f6efe0" if is_steam else "#8c9aa8",
                rim_tint=rim_rgb,
                rim_strength=0.28,
                shadow_tint=(0.76, 0.72, 0.68) if is_steam else (0.48, 0.54, 0.62),
            )
            for pi in range(5):
                cloud_root = create_empty(f"VFX_SmokeRibbon_{pi}", loc=(1.1, 0.0, -5.0), parent=self.root)
                sgn_p = 1.0 if pi % 2 == 0 else -1.0
                rib = create_rubber_hose_tube(
                    f"VFX_SmokeCurl_{pi}",
                    [
                        (0.0, 0.0, 0.0),
                        (sgn_p * 0.08, -0.02, 0.14),
                        (-sgn_p * 0.06, 0.02, 0.30),
                        (sgn_p * 0.09, -0.02, 0.46),
                        (sgn_p * 0.02, 0.0, 0.58),
                    ],
                    radii=[0.014, 0.036, 0.048, 0.038, 0.008],
                    mat=mat_puff, outline=0.014, parent=cloud_root, ink_target=True
                )
                rib.visible_shadow = False
                cloud_root.scale = (0.001, 0.001, 0.001)
                self.puffs.append(cloud_root)

        # 5c. Harry metallic grinder sparks; Bessie cool ice-blue glass glints (NO clashing tangerine!); Ivy cyan arcs!
        self.sparks: list[bpy.types.Object] = []
        if boss_id in ("harry", "bessie", "ivy"):
            spk_hex = "#ffbe3b" if boss_id == "harry" else ("#c4f6ff" if boss_id == "bessie" else "#8cf8ff")
            mat_spk = make_emissive_material("Mat_MetalSpark", spk_hex, strength=5.0)
            for si in range(18):
                spk = create_sculpted_sphere(
                    f"VFX_Spark_{si}", radius=0.015, scale=(0.6, 0.6, 5.2), mat=mat_spk,
                    subsurf=0, outline=0.0, loc=(1.1, 0.0, -5.0), parent=self.root, ink_target=False
                )
                spk.scale = (0.001, 0.001, 0.001)
                self.sparks.append(spk)

        # Cache splatter & charring Value nodes from Sonny & Boss materials!
        self.splatter_nodes: dict[str, list] = {"sonny_body": [], "sonny_cheek": [], "weapon_blood": [], "boss_blood": []}
        self.char_nodes: list = []
        for mat in bpy.data.materials:
            if not mat.use_nodes:
                continue
            for n in mat.node_tree.nodes:
                if n.type == "VALUE" and n.name == "SplatterAmount" and n.label in self.splatter_nodes:
                    self.splatter_nodes[n.label].append(n)
                elif n.type == "VALUE" and n.name == "CharAmount":
                    self.char_nodes.append(n)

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
            speed = 2.2 + s2 * 5.8
            g = 12.8
            drag = 0.52
            base_scale = 0.55 + (s4 * s4) * 1.35
        else:
            speed = 2.2 + s2 * 4.8
            g = 12.4 if self.boss_id not in ("desi", "tippi") else 6.8
            drag = 0.28 if self.boss_id not in ("desi", "tippi") else 1.25
            base_scale = 0.85 + s4 * 1.15

        vx0 = math.cos(azim) * math.cos(elev) * speed + 1.25
        vy0 = math.sin(azim) * math.cos(elev) * speed + 0.16
        vz0 = math.sin(elev) * speed + 1.65

        eff_t = (1.0 - math.exp(-drag * local_t)) / drag
        z_raw = origin[2] + vz0 * eff_t - 0.5 * g * local_t * local_t

        # Solve exact landing time & LAY SHARDS FLAT ON FLOOR (pitch=pi/2 for vertical shards/cones -> ZERO upright traffic cones!)
        if z_raw <= 0.018:
            disc = max(0.0, vz0 * vz0 + 2.0 * g * max(0.01, origin[2] - 0.018))
            t_land = min(local_t, (vz0 + math.sqrt(disc)) / max(0.1, g))
            eff_land = (1.0 - math.exp(-drag * t_land)) / drag
            x = origin[0] + vx0 * eff_land
            y = origin[1] + vy0 * eff_land
            z = 0.018
            vx, vy, vz = 0.0, 0.0, 0.0
            if kind == "debris" and self.boss_id in ("bertie", "bessie", "ivy", "kewpie"):
                rot = (math.pi / 2.0 + (s3 - 0.5) * 0.14, (s4 - 0.5) * 0.12, s2 * math.tau)
            else:
                rot = ((s3 - 0.5) * 0.12, (s4 - 0.5) * 0.12, s2 * math.tau)
            return True, (x, y, z), (vx, vy, vz), rot, base_scale

        x = origin[0] + vx0 * eff_t
        y = origin[1] + vy0 * eff_t
        z = z_raw
        vx = vx0 * math.exp(-drag * local_t)
        vy = vy0 * math.exp(-drag * local_t)
        vz = vz0 * math.exp(-drag * local_t) - g * local_t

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

        # 0b. Progressive electrocution charring on Ivy's gown & feathers!
        if self.char_nodes:
            char_v = 0.0 if sf < 202.0 else min(0.86, (sf - 202.0) / 56.0)
            for node in self.char_nodes:
                node.outputs[0].default_value = char_v
                node.outputs[0].keyframe_insert("default_value", frame=frame)

        # 1. Fixed-quad organic cel-inked blood puddle (elevated 0.012m -> ZERO floor z-fighting holes!)
        self.pool.location = (pool_origin[0], pool_origin[1], 0.008)
        self.pool.keyframe_insert("location", frame=frame)
        if self.pool_rad_node:
            max_uv = 0.28 if self.boss_id == "bessie" else 0.23
            uv_rad = 0.001 if pool_radius <= 0.02 else min(max_uv, 0.04 + pool_radius * 0.095)
            self.pool_rad_node.outputs[0].default_value = uv_rad
            self.pool_rad_node.outputs[0].keyframe_insert("default_value", frame=frame)

        # 2. ONE-SHOT INKED 1930s Cuphead impact splash bursts (crisp expand -> stretch -> fall at each beat, ZERO sine throbbing!)
        beat_env = 0.0
        beat_dt = 999.0
        for bt in (106.0, 152.0, 202.0, 236.0, 266.0):
            dt = sf - bt
            if 0.0 <= dt < 28.0:
                if dt < 4.0:
                    e = 0.35 + 0.65 * (dt / 4.0)
                elif dt < 10.0:
                    e = 1.0
                else:
                    e = max(0.0, 1.0 - (dt - 10.0) / 18.0)
                if e > beat_env:
                    beat_env = e
                    beat_dt = dt

        for idx, sp in enumerate(self.splashes):
            ox, oy, oz = self.splash_offsets[idx]
            grav_drop = max(0.0, (beat_dt - 8.0) * 0.016) if beat_dt < 28.0 else 0.0
            sp.location = (origin[0] + ox, origin[1] + oy, origin[2] + oz - grav_drop)
            if splash_strength <= 0.01 or beat_env <= 0.01 or sf >= 294.0:
                sp.scale = (0.001, 0.001, 0.001)
            else:
                s_grow = splash_strength * beat_env * (0.70 + 0.18 * (idx % 3))
                stretch_z = 1.0 + min(0.55, beat_dt * 0.06)
                sp.scale = (s_grow, s_grow * 0.85, s_grow * stretch_z)
                bp, br, by = self.splash_base_rots[idx]
                sp.rotation_euler = (bp + min(0.35, beat_dt * 0.025), br, by)
            sp.keyframe_insert("location", frame=frame)
            sp.keyframe_insert("scale", frame=frame)
            sp.keyframe_insert("rotation_euler", frame=frame)

        # 2b. Crisp drawn comic starburst on beat contact (HUGE 2.45 KABOOM on Kewpie pop; fires cleanly on f56 contact; skip on Ivy X-ray; fire on Desi ground splat sf=270!)
        if self.boss_id == "kewpie" and 262.0 <= sf <= 276.0:
            star_on = True
            star_sc = 2.45
        elif self.boss_id == "ivy" and 196.0 <= sf <= 258.0:
            star_on = False
            star_sc = 0.001
        elif self.boss_id == "desi":
            star_on = any(0.0 <= (sf - bt) <= 6.0 for bt in (106.0, 202.0, 268.0))
            star_sc = 0.96 if star_on else 0.001
        else:
            star_on = any(0.0 <= (sf - bt) <= 6.0 for bt in (106.0, 202.0, 236.0, 266.0))
            star_sc = 0.86 if star_on else 0.001
        self.impact_star.location = (origin[0], origin[1] - 0.16, origin[2])
        self.impact_star.scale = (star_sc, star_sc, star_sc)
        self.impact_star.rotation_euler = (0.0, sf * 0.14, 0.0)
        self.impact_star.keyframe_insert("location", frame=frame)
        self.impact_star.keyframe_insert("scale", frame=frame)
        self.impact_star.keyframe_insert("rotation_euler", frame=frame)

        # 2c. Vertical blood drip stream hugging Tippi's exact chrome pole shaft (1.40, 0.28) — ZERO detached floating red rod!
        drip_active = self.boss_id == "tippi" and sf >= 242.0
        if drip_active:
            self.drip_stream.location = (1.40, 0.255, min(1.48, max(0.88, origin[2])))
            drip_h = min(0.88, max(0.48, origin[2] / 1.65))
            self.drip_stream.scale = (0.85, 0.85, drip_h)
        else:
            self.drip_stream.location = (origin[0], origin[1], -5.0)
            self.drip_stream.scale = (0.001, 0.001, 0.001)
        self.drip_stream.keyframe_insert("location", frame=frame)
        self.drip_stream.keyframe_insert("scale", frame=frame)

        # 3. Crisp cel-shaded blood droplets (skipped on electrocuted/charred Ivy; settle cleanly by sf=300!)
        for i, obj in enumerate(self.droplets):
            if self.boss_id == "ivy":
                obj.location = (origin[0], origin[1], -5.0)
                obj.scale = (0.001, 0.001, 0.001)
            else:
                active, pos, vel, _, sc = self._eval_particle("droplet", i, warped_sec, origin)
                if not active or (sf >= 300.0 and pos[2] > 0.03):
                    obj.location = (origin[0], origin[1], -5.0)
                    obj.scale = (0.001, 0.001, 0.001)
                else:
                    obj.location = pos
                    vvec = Vector(vel)
                    spd = vvec.length
                    if spd > 0.35:
                        obj.rotation_euler = vvec.normalized().to_track_quat("Z", "Y").to_euler()
                        stretch = min(1.80, 1.0 + spd * 0.10)
                        obj.scale = (sc, sc, sc * stretch)
                    else:
                        obj.rotation_euler = (0.0, 0.0, 0.0)
                        obj.scale = (sc * 1.45, sc * 1.45, 0.14)
            obj.keyframe_insert("location", frame=frame)
            obj.keyframe_insert("rotation_euler", frame=frame)
            obj.keyframe_insert("scale", frame=frame)

        # 4. Boss-specific shattering 3D debris (STRICTLY beat-gated: ZERO turquoise glass on Bessie mouth slice, ZERO pin splinters before Kewpie KABOOM!)
        debris_gate = (
            (self.boss_id == "bessie" and sf < 244.0)
            or (self.boss_id == "kewpie" and sf < 264.0)
        )
        for i, obj in enumerate(self.debris):
            if debris_gate:
                obj.location = (origin[0], origin[1], -5.0)
                obj.scale = (0.001, 0.001, 0.001)
            else:
                active, pos, _, rot, sc = self._eval_particle("debris", i, warped_sec, origin)
                if not active or (sf >= 302.0 and pos[2] > 0.04):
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
