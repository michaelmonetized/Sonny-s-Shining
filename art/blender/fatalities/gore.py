"""
Cinema-grade 3D gore system (v2):
- Deep, dark, wet venous-to-arterial crimson (no neon pink spikes!)
- Fine realistic droplet distribution (hundreds of small-to-medium glossy blood drops & micro-spray,
  with modest aerodynamic stretch instead of giant spiky cones!)
- Sculpted glossy arterial splash arcs that curve organically without obscuring character silhouettes
- High-detail procedural-edge mirror-glossy floor blood pool (no flat polygon slab!)
- Sculpted wet bone/viscera chunks + boss-specific shattering 3D debris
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
from mesh_utils import create_empty, create_rubber_hose_tube, link_obj, set_smooth


def det_hash(a: int, b: int) -> float:
    h = ((a ^ 0x9E3779B9) * 0x85EBCA6B) ^ ((b + 17) * 0xC2B2AE35)
    h &= 0xFFFFFFFF
    h ^= h >> 15
    h = (h * 0x2C1B3C6D) & 0xFFFFFFFF
    h ^= h >> 12
    return (h & 0xFFFFFFFF) / 4294967296.0


def _make_droplet_mesh(name: str, mat: bpy.types.Material) -> bpy.types.Mesh:
    """Compact, realistic glossy liquid blood droplet (points along +Z for clean velocity stretch)."""
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    rings = [
        (-0.028, 0.003, 0.003),
        (-0.010, 0.011, 0.011),
        (0.008, 0.019, 0.019),
        (0.022, 0.015, 0.015),
        (0.030, 0.004, 0.004),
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
    b_cap = bm.verts.new((0, 0, -0.034))
    t_cap = bm.verts.new((0, 0, 0.034))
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


def _make_chunk_mesh(name: str, mat: bpy.types.Material, seed: int) -> bpy.types.Mesh:
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=1, radius=0.038)
    for idx, v in enumerate(bm.verts):
        v.co.x *= 0.65 + det_hash(idx * 3 + 1, seed) * 0.85
        v.co.y *= 0.55 + det_hash(idx * 3 + 2, seed) * 0.75
        v.co.z *= 0.65 + det_hash(idx * 3 + 3, seed) * 0.85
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
        # Sharp sparkling glass / vinyl / stained-glass shard
        v0 = bm.verts.new((0.0, 0.0, 0.075))
        v1 = bm.verts.new((-0.042, -0.005, -0.05))
        v2 = bm.verts.new((0.036, -0.005, -0.035))
        v3 = bm.verts.new((0.0, 0.008, 0.075))
        v4 = bm.verts.new((-0.042, 0.005, -0.05))
        v5 = bm.verts.new((0.036, 0.005, -0.035))
        bm.faces.new((v0, v1, v2))
        bm.faces.new((v3, v5, v4))
        bm.faces.new((v0, v3, v4, v1))
        bm.faces.new((v1, v4, v5, v2))
        bm.faces.new((v2, v5, v3, v0))
    elif boss_id in ("desi", "tippi"):
        bmesh.ops.create_grid(bm, x_segments=2, y_segments=4, size=0.095)
        for v in bm.verts:
            t = (v.co.y + 0.095) / 0.19
            v.co.x *= math.sin(max(0.08, t * math.pi)) * 0.48
            v.co.z = math.sin(t * math.pi) * 0.025
    elif boss_id == "kewpie":
        bmesh.ops.create_cone(bm, cap_ends=True, segments=10, radius1=0.045, radius2=0.018, depth=0.19)
    elif boss_id == "harry":
        bmesh.ops.create_cone(bm, cap_ends=True, segments=6, radius1=0.048, radius2=0.048, depth=0.032)
    else:
        bmesh.ops.create_icosphere(bm, subdivisions=1, radius=0.058)
        for v in bm.verts:
            v.co.z *= 0.30
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(mat)
    for p in mesh.polygons:
        p.use_smooth = boss_id in ("desi", "tippi", "kewpie")
    return mesh


def _make_blood_pool_plane(mat: bpy.types.Material) -> bpy.types.Object:
    """UV-mapped quad plane using procedural organic splatter alpha mask for ultra-realistic wet pooling!"""
    mesh = bpy.data.meshes.new("Gore_BloodPool")
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    v0 = bm.verts.new((-1.0, -1.0, 0.008))
    v1 = bm.verts.new((1.0, -1.0, 0.008))
    v2 = bm.verts.new((1.0, 1.0, 0.008))
    v3 = bm.verts.new((-1.0, 1.0, 0.008))
    f = bm.faces.new((v0, v1, v2, v3))
    for loop, uv in zip(f.loops, [(0, 0), (1, 0), (1, 1), (0, 1)]):
        loop[uv_layer].uv = uv
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new("Gore_BloodPool", mesh)
    obj.data.materials.append(mat)
    obj.visible_shadow = False
    obj.location = (1.18, -0.05, 0.004)
    obj.scale = (0.001, 0.001, 1.0)
    return link_obj(obj)


class GoreSystem:
    """Owns all static-topology animated gore elements for a single boss scene."""

    def __init__(self, boss_id: str, debris_hex: str, rim_rgb: tuple[float, float, float], seed: int):
        self.boss_id = boss_id
        self.seed = seed
        self.root = create_empty(f"GoreSystem_{boss_id}")

        mat_blood = make_blood_material("Mat_ArterialBlood", dark=False)
        mat_blood_dark = make_blood_material("Mat_ArterialDark", dark=True)
        mat_pool = make_blood_pool_material("Mat_WetBloodPool")
        mat_bone = make_bone_material()
        mat_debris = make_toon_material(
            f"Mat_Debris_{boss_id}",
            debris_hex,
            roughness=0.10 if boss_id in ("bertie", "ivy", "harry", "bessie") else 0.38,
            metallic=0.85 if boss_id == "harry" else 0.12,
            coat_weight=0.95 if boss_id in ("bertie", "ivy", "bessie") else 0.25,
            cel_blend=0.25,
            rim_tint=rim_rgb,
        )

        # 1. Organic jagged-edge mirror-glossy floor blood pool
        self.pool = _make_blood_pool_plane(mat_pool)
        self.pool.parent = self.root

        # 2. 4 slender, organic curving arterial spray jets (arc cleanly UP & BACK away from camera face!)
        self.ribbons: list[bpy.types.Object] = []
        ribbon_specs = [
            [(0, 0, 0), (0.28, 0.16, 0.38), (0.68, 0.28, 0.56), (1.08, 0.35, 0.22)],
            [(0, 0, 0), (0.36, -0.18, 0.28), (0.82, -0.32, 0.36), (1.24, -0.38, 0.02)],
            [(0, 0, 0), (-0.22, 0.24, 0.45), (-0.54, 0.48, 0.66), (-0.82, 0.62, 0.28)],
            [(0, 0, 0), (0.18, 0.32, 0.52), (0.48, 0.62, 0.72), (0.86, 0.85, 0.18)],
        ]
        for idx, pts in enumerate(ribbon_specs):
            r_obj = create_rubber_hose_tube(
                f"Gore_Ribbon_{idx}",
                pts,
                radii=[0.012, 0.032, 0.020, 0.005],
                mat=mat_blood if idx % 2 == 0 else mat_blood_dark,
                outline=0.0,
                resolution=14,
                bevel_res=6,
                parent=self.root,
            )
            r_obj.location = (0.95, -0.10, 1.32)
            r_obj.scale = (0.001, 0.001, 0.001)
            self.ribbons.append(r_obj)

        # 3. 200 fine-to-medium glossy blood droplets (creates a visceral cinematic spray mist & arc!)
        drop_mesh = _make_droplet_mesh("Gore_DropletMesh", mat_blood)
        self.droplets: list[bpy.types.Object] = []
        for i in range(200):
            obj = bpy.data.objects.new(f"Gore_Drop_{i:03d}", drop_mesh)
            obj.location = (0.95, -0.10, -5.0)
            obj.scale = (0.001, 0.001, 0.001)
            link_obj(obj, parent=self.root)
            self.droplets.append(obj)

        # 4. 24 tumbling wet bone & dark visceral chunks
        chunk_meshes = [
            _make_chunk_mesh(f"Gore_ChunkMesh_{k}", mat_bone if k % 2 == 0 else mat_blood_dark, seed + k * 19)
            for k in range(4)
        ]
        self.chunks: list[bpy.types.Object] = []
        for i in range(24):
            obj = bpy.data.objects.new(f"Gore_Chunk_{i:02d}", chunk_meshes[i % 4])
            obj.location = (0.95, -0.10, -5.0)
            obj.scale = (0.001, 0.001, 0.001)
            link_obj(obj, parent=self.root)
            self.chunks.append(obj)

        # 5. 36 boss-specific shattering 3D debris pieces
        deb_mesh = _make_debris_mesh(boss_id, mat_debris)
        self.debris: list[bpy.types.Object] = []
        for i in range(36):
            obj = bpy.data.objects.new(f"Gore_Debris_{i:02d}", deb_mesh)
            obj.location = (0.95, -0.10, -5.0)
            obj.scale = (0.001, 0.001, 0.001)
            link_obj(obj, parent=self.root)
            self.debris.append(obj)

        # 6. Ivy smooth glowing electric arcs (zero >3Hz strobe!)
        self.voltage_arcs: list[bpy.types.Object] = []
        if boss_id == "ivy":
            mat_volt = make_emissive_material("Mat_VoltageArc", "#6cf4ff", strength=7.5)
            for vi in range(5):
                ang = vi * 1.25
                pts = [
                    (0.0, 0.0, 0.0),
                    (math.cos(ang) * 0.24, math.sin(ang) * 0.24, 0.22),
                    (math.cos(ang + 0.5) * 0.44, math.sin(ang + 0.5) * 0.44, -0.10),
                    (math.cos(ang + 0.9) * 0.34, math.sin(ang + 0.9) * 0.34, 0.46),
                ]
                arc = create_rubber_hose_tube(f"Ivy_Arc_{vi}", pts, radii=0.013, mat=mat_volt, outline=0.0, parent=self.root)
                arc.location = (1.10, -0.10, 1.35)
                arc.scale = (0.001, 0.001, 0.001)
                self.voltage_arcs.append(arc)

    def _eval_particle(
        self,
        kind: str,
        idx: int,
        warped_sec: float,
        origin: tuple[float, float, float],
    ) -> tuple[bool, tuple[float, float, float], tuple[float, float, float], tuple[float, float, float], float]:
        first_wave_n = 120 if kind == "droplet" else (14 if kind == "chunk" else 20)
        wave = 0 if idx < first_wave_n else (1 + (idx % 3))
        wave_start = (0.0, 0.22, 0.50, 0.78)[wave]
        local_t = warped_sec - wave_start
        if local_t <= 0.0:
            return False, origin, (0, 0, 0), (0, 0, 0), 0.001

        s0 = det_hash(idx * 13 + 1, self.seed + wave * 31)
        s1 = det_hash(idx * 13 + 2, self.seed + wave * 31)
        s2 = det_hash(idx * 13 + 3, self.seed + wave * 31)
        s3 = det_hash(idx * 13 + 4, self.seed + wave * 31)
        s4 = det_hash(idx * 13 + 5, self.seed + wave * 31)

        # Spray bursts dramatically OUT the back/sides/top of the impact wound so Sonny & Boss stay heroically readable!
        azim = -0.75 + s0 * 3.85  # fans mostly right, up, and back-right around the impact
        elev = -0.08 + s1 * 1.12
        if kind == "droplet":
            speed = 2.2 + s2 * 7.2
            g = 9.8
            drag = 0.55
            # Natural droplet size distribution: many fine mist drops + fewer juicy globs!
            base_scale = 0.45 + (s4 * s4) * 1.45
        elif kind == "chunk":
            speed = 1.8 + s2 * 4.8
            g = 11.8
            drag = 0.26
            base_scale = 0.65 + s4 * 0.90
        else:
            speed = 2.2 + s2 * 5.8
            g = 10.6 if self.boss_id not in ("desi", "tippi") else 3.8
            drag = 0.28 if self.boss_id not in ("desi", "tippi") else 1.35
            base_scale = 0.75 + s4 * 1.15

        vx0 = math.cos(azim) * math.cos(elev) * speed + 1.15
        vy0 = math.sin(azim) * math.cos(elev) * speed + 0.25
        vz0 = math.sin(elev) * speed + 1.95

        eff_t = (1.0 - math.exp(-drag * local_t)) / drag
        x = origin[0] + vx0 * eff_t
        y = origin[1] + vy0 * eff_t
        z = origin[2] + vz0 * eff_t - 0.5 * g * local_t * local_t

        vx = vx0 * math.exp(-drag * local_t)
        vy = vy0 * math.exp(-drag * local_t)
        vz = vz0 * math.exp(-drag * local_t) - g * local_t

        if z < 0.025:
            z = 0.025
            vx *= 0.08
            vy *= 0.08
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
        pool_radius: float,
        ribbon_strength: float,
    ) -> None:
        # 1. Floor blood pool (organic procedural alpha mask plane)
        pr = max(0.001, pool_radius * 1.45)
        self.pool.location = (origin[0] + 0.22, origin[1] + 0.05, 0.004)
        self.pool.scale = (pr, pr * 0.90, 1.0)
        self.pool.keyframe_insert("location", frame=frame)
        self.pool.keyframe_insert("scale", frame=frame)

        # 2. Slender curved arterial spray arcs
        for idx, rib in enumerate(self.ribbons):
            rib.location = origin
            if ribbon_strength <= 0.005:
                rib.scale = (0.001, 0.001, 0.001)
            else:
                pulse = 0.88 + 0.18 * math.sin(warped_sec * 6.0 + idx * 1.2)
                s = ribbon_strength * (0.72 + 0.14 * (idx % 2)) * pulse
                rib.scale = (s, s, s)
                rib.rotation_euler = (
                    0.08 * math.sin(warped_sec * 3.0 + idx),
                    0.10 * math.cos(warped_sec * 2.4 + idx),
                    idx * 0.12 + warped_sec * 0.28,
                )
            rib.keyframe_insert("location", frame=frame)
            rib.keyframe_insert("scale", frame=frame)
            rib.keyframe_insert("rotation_euler", frame=frame)

        # 3. Realistic aerodynamic blood droplets (restrained stretch <= 1.85 so they look like liquid, not needles!)
        for i, obj in enumerate(self.droplets):
            active, pos, vel, _, sc = self._eval_particle("droplet", i, warped_sec, origin)
            if not active:
                obj.location = (origin[0], origin[1], -4.0)
                obj.scale = (0.001, 0.001, 0.001)
            else:
                obj.location = pos
                vvec = Vector(vel)
                spd = vvec.length
                if spd > 0.35:
                    quat = vvec.normalized().to_track_quat("Z", "Y")
                    obj.rotation_euler = quat.to_euler()
                    stretch = min(1.85, 1.0 + spd * 0.12)
                else:
                    obj.rotation_euler = (0.0, 0.0, 0.0)
                    stretch = 0.35
                obj.scale = (sc, sc, sc * stretch)
            obj.keyframe_insert("location", frame=frame)
            obj.keyframe_insert("rotation_euler", frame=frame)
            obj.keyframe_insert("scale", frame=frame)

        # 4. Bone & visceral chunks
        for i, obj in enumerate(self.chunks):
            active, pos, _, rot, sc = self._eval_particle("chunk", i, warped_sec, origin)
            if not active:
                obj.location = (origin[0], origin[1], -4.0)
                obj.scale = (0.001, 0.001, 0.001)
            else:
                obj.location = pos
                obj.rotation_euler = rot
                obj.scale = (sc, sc, sc)
            obj.keyframe_insert("location", frame=frame)
            obj.keyframe_insert("rotation_euler", frame=frame)
            obj.keyframe_insert("scale", frame=frame)

        # 5. Boss-specific shattering debris
        for i, obj in enumerate(self.debris):
            active, pos, _, rot, sc = self._eval_particle("debris", i, warped_sec, origin)
            if not active:
                obj.location = (origin[0], origin[1], -4.0)
                obj.scale = (0.001, 0.001, 0.001)
            else:
                obj.location = pos
                obj.rotation_euler = rot
                obj.scale = (sc, sc, sc)
            obj.keyframe_insert("location", frame=frame)
            obj.keyframe_insert("rotation_euler", frame=frame)
            obj.keyframe_insert("scale", frame=frame)

        # 6. Ivy smooth glowing voltage arcs
        for vi, arc in enumerate(self.voltage_arcs):
            arc.location = origin
            if sf < 106 or sf >= 292:
                arc.scale = (0.001, 0.001, 0.001)
            else:
                ramp = min(1.0, (sf - 106.0) / 140.0)
                s = 0.4 + ramp * 0.95
                arc.scale = (s, s, s)
                arc.rotation_euler = (0.2 * vi, 0.0, warped_sec * 1.4 + vi * 1.2)
            arc.keyframe_insert("location", frame=frame)
            arc.keyframe_insert("scale", frame=frame)
            arc.keyframe_insert("rotation_euler", frame=frame)
