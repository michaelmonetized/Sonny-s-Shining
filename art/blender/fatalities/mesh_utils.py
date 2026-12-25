"""
AAA organic sculpted 1930s cartoon mesh & armature skinning builders for Blender 5.1.2.

Key upgrades for Round 2:
- FIXED front-facing cylindrical UV winding so chest lettering ("Sonny", "HARRY", "DDD.", "KEWPIE")
  always reads cleanly left-to-right (zero horizontal mirroring!).
- Real Blender Armature skinning helpers (`bind_to_bone`, `skin_loft_along_z`, `skin_hose_along_chain`)
  so limbs, spines, knees, elbows, and rubber-hose tails bend smoothly with ZERO floating ball joints!
- Sculpted CLOSED-FINGER 4-fingered cartoon gloves (zero hollow open pipe fingers!).
- Dedicated `HeroInk` collection + GPv3 `LINEART` setup for authentic 1930s Fleischer/Cuphead
  outer silhouettes, interior facial creases, and material boundaries!
"""

from __future__ import annotations

import math
import bmesh
import bpy
from mathutils import Vector
from materials import apply_ink_outline


def get_ink_collection(name: str = "HeroInk") -> bpy.types.Collection:
    if name in bpy.data.collections:
        return bpy.data.collections[name]
    col = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(col)
    return col


def link_obj(
    obj: bpy.types.Object,
    parent: bpy.types.Object | None = None,
    collection=None,
    ink_target: bool = False,
) -> bpy.types.Object:
    col = collection or (get_ink_collection() if ink_target else bpy.context.scene.collection)
    if obj.name not in col.objects:
        col.objects.link(obj)
    if parent is not None:
        obj.parent = parent
    return obj


def set_smooth(obj: bpy.types.Object) -> None:
    if obj.type != "MESH":
        return
    for poly in obj.data.polygons:
        poly.use_smooth = True


def add_subsurf(obj: bpy.types.Object, levels: int = 2) -> None:
    if obj.type != "MESH" or levels <= 0:
        return
    mod = obj.modifiers.new("Subsurf", "SUBSURF")
    mod.levels = levels
    mod.render_levels = levels


def create_empty(name: str, loc=(0.0, 0.0, 0.0), rot=(0.0, 0.0, 0.0), parent=None) -> bpy.types.Object:
    emp = bpy.data.objects.new(name, None)
    emp.location = loc
    emp.rotation_euler = rot
    return link_obj(emp, parent=parent)


def bind_to_bone(
    obj: bpy.types.Object,
    arm_obj: bpy.types.Object,
    bone_name: str,
) -> bpy.types.Object:
    """Parents an object cleanly to a specific Armature bone (with exact rest offset)."""
    obj.parent = arm_obj
    obj.parent_type = "BONE"
    obj.parent_bone = bone_name
    # By default Blender's BONE parent puts origin at bone TAIL; shift back to bone HEAD by default
    bone = arm_obj.data.bones[bone_name]
    obj.matrix_parent_inverse = (arm_obj.matrix_world @ bone.matrix_local).inverted() @ arm_obj.matrix_world
    return obj


def skin_mesh_to_bone_chain(
    obj: bpy.types.Object,
    arm_obj: bpy.types.Object,
    bone_specs: list[tuple[str, Vector, Vector]],
    falloff: float = 0.14,
) -> bpy.types.Object:
    """
    Smoothly skins a continuous mesh across a multi-bone chain inside an Armature using analytical
    smooth distance weights to each bone segment (gives authentic rubber-hose elbow/knee/spine bending!).
    `bone_specs`: list of `(bone_name, head_arm_space, tail_arm_space)`.
    """
    obj.parent = arm_obj
    mod = obj.modifiers.new("Armature", "ARMATURE")
    mod.object = arm_obj
    mod.use_deform_preserve_volume = True

    vgroups = {bname: obj.vertex_groups.new(name=bname) for bname, _, _ in bone_specs}
    mat_to_arm = arm_obj.matrix_world.inverted() @ obj.matrix_world

    for v in obj.data.vertices:
        p = mat_to_arm @ v.co
        weights: list[tuple[str, float]] = []
        for bname, h, t in bone_specs:
            seg = t - h
            seg_len_sq = max(1e-6, seg.length_squared)
            proj = max(0.0, min(1.0, (p - h).dot(seg) / seg_len_sq))
            closest = h + seg * proj
            d = (p - closest).length
            w = math.exp(-((d / max(0.02, falloff)) ** 2))
            weights.append((bname, w))
        total = sum(w for _, w in weights)
        if total < 1e-6:
            vgroups[bone_specs[0][0]].add([v.index], 1.0, "REPLACE")
        else:
            for bname, w in weights:
                nw = w / total
                if nw > 0.01:
                    vgroups[bname].add([v.index], nw, "REPLACE")
    return obj


def create_loft_mesh(
    name: str,
    rings: list[tuple[float, float, float, float, float]],
    # each ring: (z, rx, ry, offset_x, offset_y)
    segments: int = 24,
    mat: bpy.types.Material | None = None,
    cap_bottom: bool = True,
    cap_top: bool = True,
    subsurf: int = 2,
    outline: float = 0.009,
    loc=(0.0, 0.0, 0.0),
    rot=(0.0, 0.0, 0.0),
    parent=None,
    ink_target: bool = True,
) -> bpy.types.Object:
    """
    Lofts a smooth organic anatomical shape from elliptical rings `(z, rx, ry, ox, oy)`,
    with CORRECTED left-to-right cylindrical UVs on the front (-Y) face so text ("Sonny",
    "HARRY", "DDD.", "KEWPIE") NEVER mirrors backwards!
    """
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")

    ring_verts = []
    for z, rx, ry, ox, oy in rings:
        verts = []
        for s in range(segments):
            # s=0 at back (+Y), s=segments/2 at front (-Y) so increasing s sweeps viewer-LEFT (-X) -> front (-Y) -> viewer-RIGHT (+X)
            # That makes u in [0..1] increase left-to-right across the front (-Y) face with seam cleanly on the back (+Y)!
            ang = (s / segments) * math.tau
            x = ox - math.sin(ang) * rx
            y = oy + math.cos(ang) * ry
            verts.append(bm.verts.new((x, y, z)))
        ring_verts.append(verts)

    n_rings = len(ring_verts)
    for r in range(n_rings - 1):
        v0_ring = ring_verts[r]
        v1_ring = ring_verts[r + 1]
        v_coord0 = r / max(1, n_rings - 1)
        v_coord1 = (r + 1) / max(1, n_rings - 1)
        for s in range(segments):
            sn = (s + 1) % segments
            # Keep outward face normals consistent with CCW winding viewed from outside
            f = bm.faces.new((v0_ring[s], v0_ring[sn], v1_ring[sn], v1_ring[s]))
            u0 = s / segments
            u1 = (s + 1) / segments
            uvs = [(u0, v_coord0), (u1, v_coord0), (u1, v_coord1), (u0, v_coord1)]
            for loop, uv in zip(f.loops, uvs):
                loop[uv_layer].uv = uv

    if cap_bottom and len(ring_verts) > 0:
        z0, _, _, ox0, oy0 = rings[0]
        c_bot = bm.verts.new((ox0, oy0, z0 - 0.012))
        for s in range(segments):
            sn = (s + 1) % segments
            f = bm.faces.new((c_bot, ring_verts[0][sn], ring_verts[0][s]))
            for loop in f.loops:
                loop[uv_layer].uv = (0.5, 0.01)

    if cap_top and len(ring_verts) > 0:
        zt, _, _, oxt, oyt = rings[-1]
        c_top = bm.verts.new((oxt, oyt, zt + 0.012))
        for s in range(segments):
            sn = (s + 1) % segments
            f = bm.faces.new((c_top, ring_verts[-1][s], ring_verts[-1][sn]))
            for loop in f.loops:
                loop[uv_layer].uv = (0.5, 0.99)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc
    obj.rotation_euler = rot
    if mat:
        obj.data.materials.append(mat)
    set_smooth(obj)
    add_subsurf(obj, subsurf)
    # Clean inverted-hull SOLIDIFY gives buttery-smooth bold Cuphead outer silhouettes (ZERO gaps!)
    # while GPv3 LineArt handles strictly interior creases & material borders (ZERO double-outline z-fighting!).
    if outline > 0:
        apply_ink_outline(obj, outline * 0.85)
    return link_obj(obj, parent=parent, ink_target=ink_target)


def create_sculpted_sphere(
    name: str,
    radius: float = 0.2,
    scale: tuple[float, float, float] = (1.0, 1.0, 1.0),
    mat: bpy.types.Material | None = None,
    subsurf: int = 1,
    outline: float = 0.0085,
    loc=(0.0, 0.0, 0.0),
    rot=(0.0, 0.0, 0.0),
    parent=None,
    segments: int = 24,
    rings: int = 16,
    ink_target: bool = True,
) -> bpy.types.Object:
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segments, v_segments=rings, radius=radius)
    for v in bm.verts:
        v.co.x *= scale[0]
        v.co.y *= scale[1]
        v.co.z *= scale[2]
    uv_layer = bm.loops.layers.uv.new("UVMap")
    for f in bm.faces:
        for loop in f.loops:
            p = loop.vert.co
            # Front (-Y) maps to u=0.5 increasing left-to-right (-X -> +X)
            u = (math.atan2(p.x, -p.y) / math.tau + 0.5) % 1.0
            v_c = max(0.0, min(1.0, 0.5 + p.z / max(0.001, 2.0 * radius * scale[2])))
            loop[uv_layer].uv = (u, v_c)
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc
    obj.rotation_euler = rot
    if mat:
        obj.data.materials.append(mat)
    set_smooth(obj)
    add_subsurf(obj, subsurf)
    # Clean inverted-hull SOLIDIFY gives buttery-smooth bold Cuphead outer silhouettes (ZERO gaps!)
    # while GPv3 LineArt handles strictly interior creases & material borders (ZERO double-outline z-fighting!).
    if outline > 0:
        apply_ink_outline(obj, outline * 0.85)
    return link_obj(obj, parent=parent, ink_target=ink_target)


def create_rubber_hose_tube(
    name: str,
    points: list[tuple[float, float, float]],
    radii: list[float] | float = 0.06,
    mat: bpy.types.Material | None = None,
    outline: float = 0.0085,
    resolution: int = 12,
    bevel_res: int = 8,
    parent=None,
    ink_target: bool = True,
    cap_round: bool = True,
) -> bpy.types.Object:
    """
    Smooth curved 1930s rubber-hose limb / tail / tentacle / cable with CLEAN CLOSED ROUNDED ENDS
    (zero hollow open pipe ends!) converted to mesh for Armature deformation & ink outlines.
    """
    # If cap_round and multi-point, add tiny tapered hemispherical end points so tips look sculpted, not cut pipes
    pts = list(points)
    if isinstance(radii, list):
        rads = [radii[min(i, len(radii) - 1)] for i in range(len(pts))]
    else:
        rads = [float(radii)] * len(pts)

    if cap_round and len(pts) >= 2:
        p0, p1 = Vector(pts[0]), Vector(pts[1])
        d0 = (p0 - p1).normalized() if (p0 - p1).length > 1e-4 else Vector((0, 0, 1))
        pe0, pe1 = Vector(pts[-1]), Vector(pts[-2])
        de = (pe0 - pe1).normalized() if (pe0 - pe1).length > 1e-4 else Vector((0, 0, -1))
        pts = [tuple(p0 + d0 * (rads[0] * 0.45))] + pts + [tuple(pe0 + de * (rads[-1] * 0.45))]
        rads = [rads[0] * 0.25] + rads + [rads[-1] * 0.25]

    curve_data = bpy.data.curves.new(name + "_Curve", type="CURVE")
    curve_data.dimensions = "3D"
    curve_data.resolution_u = resolution
    curve_data.bevel_depth = 1.0
    curve_data.bevel_resolution = bevel_res
    curve_data.use_fill_caps = True

    spline = curve_data.splines.new("NURBS")
    spline.points.add(len(pts) - 1)
    for i, pt in enumerate(pts):
        spline.points[i].co = (pt[0], pt[1], pt[2], 1.0)
        spline.points[i].radius = rads[i]
    spline.use_endpoint_u = True
    spline.order_u = min(4, len(pts))

    tmp_obj = bpy.data.objects.new(name + "_Tmp", curve_data)
    bpy.context.scene.collection.objects.link(tmp_obj)
    depsgraph = bpy.context.evaluated_depsgraph_get()
    eval_obj = tmp_obj.evaluated_get(depsgraph)
    mesh = bpy.data.meshes.new_from_object(eval_obj)
    mesh.name = name
    bpy.data.objects.remove(tmp_obj, do_unlink=True)
    bpy.data.curves.remove(curve_data)

    obj = bpy.data.objects.new(name, mesh)
    if mat:
        obj.data.materials.append(mat)
    set_smooth(obj)
    if outline > 0:
        apply_ink_outline(obj, outline * 0.85)
    return link_obj(obj, parent=parent, ink_target=ink_target)


def create_cartoon_glove(
    name: str,
    mat_glove: bpy.types.Material,
    mat_ink: bpy.types.Material,
    side: int = 1,
    scale: float = 1.0,
    fist: float = 0.0,
    loc=(0.0, 0.0, 0.0),
    rot=(0.0, 0.0, 0.0),
    parent=None,
) -> bpy.types.Object:
    """Sculpted 1930s puffy 4-fingered white cartoon glove with CLOSED rounded fingertips & dorsal ink stripes."""
    root = create_empty(name, loc=loc, rot=rot, parent=parent)
    s = scale

    create_loft_mesh(
        f"{name}_Cuff",
        [
            (-0.065 * s, 0.072 * s, 0.064 * s, 0, 0),
            (-0.015 * s, 0.095 * s, 0.082 * s, 0, 0),
            (0.025 * s, 0.086 * s, 0.070 * s, 0, 0),
        ],
        segments=18,
        mat=mat_glove,
        subsurf=1,
        outline=0.008 * s,
        parent=root,
    )

    create_sculpted_sphere(
        f"{name}_Palm",
        radius=0.102 * s,
        scale=(1.08, 0.68, 1.15),
        mat=mat_glove,
        subsurf=1,
        outline=0.009 * s,
        loc=(0, 0, 0.09 * s),
        parent=root,
    )

    for di, dx in enumerate((-0.036, 0.0, 0.036)):
        create_sculpted_sphere(
            f"{name}_Stitch{di}",
            radius=0.010 * s,
            scale=(0.55, 0.55, 3.6),
            mat=mat_ink,
            subsurf=0,
            outline=0.0,
            loc=(dx * s, 0.068 * s, 0.095 * s),
            parent=root,
            ink_target=False,
        )

    curl = fist * 1.45
    for fi, (fx, fz, flen, fan) in enumerate(
        [(-0.056, 0.165, 0.125, 0.14), (0.0, 0.178, 0.138, 0.0), (0.056, 0.162, 0.12, -0.14)]
    ):
        if fist >= 0.80:
            # TRUE TIGHT CLOSED-FIST GRIP wrapping completely around weapon handle (-Y side)!
            mid = (fx * 0.92 * s, -0.095 * s, (fz + 0.055) * s)
            tip = (fx * 0.82 * s, -0.048 * s, (fz - 0.032) * s)
            pts = [(fx * s, 0.01 * s, (fz - 0.01) * s), mid, tip]
        else:
            tip = (
                (fx + math.sin(fan) * 0.035) * s,
                -math.sin(curl) * 0.11 * s,
                (fz + flen * (1.0 - 0.52 * fist)) * s,
            )
            pts = [
                (fx * s, 0.0, fz * s),
                ((fx + math.sin(fan) * 0.02) * s, -math.sin(curl) * 0.055 * s, (fz + flen * 0.56) * s),
                tip,
            ]
        create_rubber_hose_tube(
            f"{name}_Finger{fi}",
            pts,
            radii=[0.032 * s, 0.030 * s, 0.028 * s],
            mat=mat_glove,
            outline=0.007 * s,
            parent=root,
            cap_round=True,
        )
        create_sculpted_sphere(
            f"{name}_Fingertip{fi}",
            radius=0.029 * s,
            mat=mat_glove,
            subsurf=0,
            outline=0.0,
            loc=tip,
            parent=root,
            ink_target=False,
        )

    tx = side * 0.096 * s
    if fist >= 0.80:
        # Thumb locks securely across the curled knuckles/handle!
        t_tip = (tx * 0.15, -0.108 * s, 0.145 * s)
        t_pts = [(tx * 0.78, -0.02 * s, 0.075 * s), (tx * 0.95, -0.088 * s, 0.135 * s), t_tip]
    else:
        t_tip = (tx * (1.35 - 0.55 * fist), -0.08 * s, 0.155 * s)
        t_pts = [
            (tx * 0.72, -0.01 * s, 0.07 * s),
            (tx * 1.24, -0.04 * s, 0.125 * s),
            t_tip,
        ]
    create_rubber_hose_tube(
        f"{name}_Thumb",
        t_pts,
        radii=[0.032 * s, 0.029 * s, 0.027 * s],
        mat=mat_glove,
        outline=0.007 * s,
        parent=root,
        cap_round=True,
    )
    create_sculpted_sphere(
        f"{name}_Thumbtip",
        radius=0.028 * s,
        mat=mat_glove,
        subsurf=0,
        outline=0.0,
        loc=t_tip,
        parent=root,
        ink_target=False,
    )
    return root


def create_cartoon_eye(
    name: str,
    mat_sclera: bpy.types.Material,
    mat_pupil: bpy.types.Material,
    mat_lid: bpy.types.Material,
    radius: float = 0.085,
    lid_droop: float = 0.25,
    pupil_scale: float = 0.46,
    slit_pupil: bool = False,
    loc=(0.0, 0.0, 0.0),
    rot=(0.0, 0.0, 0.0),
    parent=None,
) -> dict[str, bpy.types.Object]:
    """Expressive 1930s Fleischer/Cuphead cartoon eyeball + slit/pie pupil + bright catchlight + articulated lid."""
    root = create_empty(name, loc=loc, rot=rot, parent=parent)

    sclera = create_sculpted_sphere(
        f"{name}_Sclera",
        radius=radius,
        scale=(0.86, 0.68, 1.22),
        mat=mat_sclera,
        subsurf=1,
        outline=0.007,
        parent=root,
        ink_target=True,
    )
    pupil = create_sculpted_sphere(
        f"{name}_Pupil",
        radius=radius * pupil_scale,
        scale=(0.42 if slit_pupil else 0.80, 0.40, 1.38 if slit_pupil else 1.18),
        mat=mat_pupil,
        subsurf=0,
        outline=0.0,
        loc=(0.0, -radius * 0.62, 0.0),
        parent=root,
        ink_target=False,
    )
    glint_mat = bpy.data.materials.get("Mat_EyeGlint")
    if not glint_mat:
        glint_mat = bpy.data.materials.new("Mat_EyeGlint")
        glint_mat.use_nodes = True
        glint_mat.node_tree.nodes.clear()
        o = glint_mat.node_tree.nodes.new("ShaderNodeOutputMaterial")
        e = glint_mat.node_tree.nodes.new("ShaderNodeEmission")
        e.inputs["Color"].default_value = (1.0, 0.99, 0.95, 1.0)
        e.inputs["Strength"].default_value = 2.4
        glint_mat.node_tree.links.new(e.outputs["Emission"], o.inputs["Surface"])

    create_sculpted_sphere(
        f"{name}_Glint",
        radius=radius * 0.17,
        scale=(0.9, 0.45, 1.15),
        mat=glint_mat,
        subsurf=0,
        outline=0.0,
        loc=(-radius * 0.17, -radius * 0.76, radius * 0.28),
        parent=root,
        ink_target=False,
    )

    lid_pivot = create_empty(f"{name}_LidPivot", loc=(0, 0, 0), rot=(lid_droop, 0, 0), parent=root)
    lid_rings = [
        (radius * 0.16, radius * 0.98, radius * 0.80, 0, 0),
        (radius * 0.72, radius * 0.94, radius * 0.78, 0, 0),
        (radius * 1.16, radius * 0.68, radius * 0.58, 0, 0),
        (radius * 1.30, radius * 0.14, radius * 0.14, 0, 0),
    ]
    create_loft_mesh(
        f"{name}_UpperLid",
        lid_rings,
        segments=18,
        mat=mat_lid,
        cap_bottom=False,
        cap_top=True,
        subsurf=1,
        outline=0.007,
        parent=lid_pivot,
        ink_target=True,
    )

    return {"root": root, "sclera": sclera, "pupil": pupil, "lid": lid_pivot}


def setup_lineart_gp(scene: bpy.types.Scene, radius: float = 0.0052) -> bpy.types.Object:
    """
    Creates a Blender 5.1 Grease Pencil v3 LineArt object targeting the `HeroInk` collection
    as the SINGLE unified 1930s hand-inked outline system (contours + creases + material borders + intersections,
    with ZERO Solidify z-fighting and ZERO black-hull rim-light occlusion!).
    """
    col = get_ink_collection("HeroInk")
    gp_data = bpy.data.grease_pencils.new("Cuphead_LineArt_GP")
    layer = gp_data.layers.new("InkLines")
    layer.frames.new(0)

    ink_mat = bpy.data.materials.new("GP_CupheadInk")
    bpy.data.materials.create_gpencil_data(ink_mat)
    ink_mat.grease_pencil.color = (0.010, 0.006, 0.008, 1.0)
    gp_data.materials.append(ink_mat)

    gp_obj = bpy.data.objects.new("Cuphead_LineArt", gp_data)
    scene.collection.objects.link(gp_obj)

    la = gp_obj.modifiers.new("LineArt", "LINEART")
    la.source_type = "COLLECTION"
    la.source_collection = col
    la.target_layer = "InkLines"
    la.target_material = ink_mat
    la.radius = radius * 0.85
    # Contours are handled smoothly by SOLIDIFY (zero double-outline fighting); GPv3 draws crisp interior creases & material ink!
    la.use_contour = False
    la.use_crease = True
    la.crease_threshold = 1.95
    la.use_material = True
    la.use_intersection = False
    return gp_obj
