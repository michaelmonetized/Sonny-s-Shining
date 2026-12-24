"""
Organic sculpted 1930s cartoon mesh builders (bmesh lofted profiles, Bezier rubber-hose
limbs, articulated cartoon hands/gloves, pie-cut expressive eyes, and automatic Subsurf
+ Inverted-Hull Ink Outline helpers).

No raw flat boxes or blocky cylinders: every body part uses smooth multi-station anatomical
cross-sections with clean cylindrical/planar UVs so textures and cel-shading read like a
sculpted 1930s cartoon film.
"""

from __future__ import annotations

import math
import bmesh
import bpy
from mathutils import Euler, Matrix, Vector
from materials import apply_ink_outline


def link_obj(obj: bpy.types.Object, parent: bpy.types.Object | None = None, collection=None) -> bpy.types.Object:
    col = collection or bpy.context.scene.collection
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


def create_loft_mesh(
    name: str,
    rings: list[tuple[float, float, float, float, float]],
    # each ring: (z, rx, ry, offset_x, offset_y)
    segments: int = 24,
    mat: bpy.types.Material | None = None,
    cap_bottom: bool = True,
    cap_top: bool = True,
    subsurf: int = 2,
    outline: float = 0.015,
    loc=(0.0, 0.0, 0.0),
    rot=(0.0, 0.0, 0.0),
    parent=None,
) -> bpy.types.Object:
    """
    Lofts a smooth organic anatomical shape from an ordered list of elliptical cross-section
    rings `(z, rx, ry, offset_x, offset_y)`, with clean cylindrical UVs where front (+X or -Y
    depending on rotation) maps neatly onto u=0.5.
    """
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")

    ring_verts = []
    for r_idx, (z, rx, ry, ox, oy) in enumerate(rings):
        verts = []
        for s in range(segments):
            # Angle 0 at -Y (front facing -Y camera), wrapping smoothly around
            ang = (s / segments) * math.tau
            x = ox + math.sin(ang) * rx
            y = oy - math.cos(ang) * ry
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
            f = bm.faces.new((v0_ring[s], v0_ring[sn], v1_ring[sn], v1_ring[s]))
            # Map angle=0 (front -Y) to u=0.5 left-to-right so "Sonny", "HARRY", "DDD.", "KEWPIE" read forward!
            u0 = 1.0 - (((s / segments) + 0.5) % 1.0)
            u1 = 1.0 - ((((s + 1) / segments) + 0.5) % 1.0)
            if u1 > u0:
                u1 = 0.0
            uvs = [(u0, v_coord0), (u1, v_coord0), (u1, v_coord1), (u0, v_coord1)]
            for loop, uv in zip(f.loops, uvs):
                loop[uv_layer].uv = uv

    if cap_bottom and len(ring_verts) > 0:
        z0, _, _, ox0, oy0 = rings[0]
        c_bot = bm.verts.new((ox0, oy0, z0 - 0.015))
        for s in range(segments):
            sn = (s + 1) % segments
            f = bm.faces.new((c_bot, ring_verts[0][sn], ring_verts[0][s]))
            for loop in f.loops:
                loop[uv_layer].uv = (0.5, 0.99)

    if cap_top and len(ring_verts) > 0:
        zt, _, _, oxt, oyt = rings[-1]
        c_top = bm.verts.new((oxt, oyt, zt + 0.015))
        for s in range(segments):
            sn = (s + 1) % segments
            f = bm.faces.new((c_top, ring_verts[-1][s], ring_verts[-1][sn]))
            for loop in f.loops:
                loop[uv_layer].uv = (0.5, 0.01)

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
    if outline > 0:
        apply_ink_outline(obj, outline)
    return link_obj(obj, parent=parent)


def create_sculpted_sphere(
    name: str,
    radius: float = 0.2,
    scale: tuple[float, float, float] = (1.0, 1.0, 1.0),
    mat: bpy.types.Material | None = None,
    subsurf: int = 1,
    outline: float = 0.014,
    loc=(0.0, 0.0, 0.0),
    rot=(0.0, 0.0, 0.0),
    parent=None,
    segments: int = 24,
    rings: int = 16,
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
            u = (math.atan2(p.x, -p.y) / math.tau + 0.5) % 1.0
            v = max(0.0, min(1.0, 0.5 + p.z / max(0.001, 2.0 * radius * scale[2])))
            loop[uv_layer].uv = (u, v)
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
    if outline > 0:
        apply_ink_outline(obj, outline)
    return link_obj(obj, parent=parent)


def create_rubber_hose_tube(
    name: str,
    points: list[tuple[float, float, float]],
    radii: list[float] | float = 0.06,
    mat: bpy.types.Material | None = None,
    outline: float = 0.013,
    resolution: int = 12,
    bevel_res: int = 8,
    parent=None,
) -> bpy.types.Object:
    """
    Creates a smooth curved 1930s rubber-hose limb / tail / tentacle / cable using a NURBS/Poly
    beveled curve converted cleanly to a smooth UV-mapped mesh so Solidify ink outlines work!
    """
    curve_data = bpy.data.curves.new(name + "_Curve", type="CURVE")
    curve_data.dimensions = "3D"
    curve_data.resolution_u = resolution
    curve_data.bevel_depth = 1.0 if isinstance(radii, list) else radii
    curve_data.bevel_resolution = bevel_res
    curve_data.use_fill_caps = True

    spline = curve_data.splines.new("NURBS")
    spline.points.add(len(points) - 1)
    for i, pt in enumerate(points):
        spline.points[i].co = (pt[0], pt[1], pt[2], 1.0)
        if isinstance(radii, list):
            spline.points[i].radius = radii[min(i, len(radii) - 1)]
        else:
            spline.points[i].radius = 1.0
    spline.use_endpoint_u = True
    spline.order_u = min(4, len(points))

    # Convert curve to mesh cleanly so ink outline Solidify works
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
        apply_ink_outline(obj, outline)
    return link_obj(obj, parent=parent)


def create_cartoon_glove(
    name: str,
    mat_glove: bpy.types.Material,
    mat_ink: bpy.types.Material,
    side: int = 1,  # +1 right, -1 left
    scale: float = 1.0,
    fist: float = 0.0,  # 0 = open expressive hand, 1 = gripping/clenched fist
    loc=(0.0, 0.0, 0.0),
    rot=(0.0, 0.0, 0.0),
    parent=None,
) -> bpy.types.Object:
    """Iconic 1930s puffy 4-fingered white cartoon glove with cuff, thumb, 3 fingers & dorsal ink lines."""
    root = create_empty(name, loc=loc, rot=rot, parent=parent)
    s = scale

    # Flared wrist cuff
    create_loft_mesh(
        f"{name}_Cuff",
        [
            (-0.07 * s, 0.075 * s, 0.068 * s, 0, 0),
            (-0.02 * s, 0.095 * s, 0.082 * s, 0, 0),
            (0.02 * s, 0.088 * s, 0.072 * s, 0, 0),
        ],
        segments=18,
        mat=mat_glove,
        subsurf=1,
        outline=0.011 * s,
        parent=root,
    )

    # Plump rounded palm
    create_sculpted_sphere(
        f"{name}_Palm",
        radius=0.10 * s,
        scale=(1.05, 0.68, 1.15),
        mat=mat_glove,
        subsurf=1,
        outline=0.012 * s,
        loc=(0, 0, 0.09 * s),
        parent=root,
    )

    # 3 classic cartoon dorsal ink stripes on back of hand
    for di, dx in enumerate((-0.036, 0.0, 0.036)):
        create_sculpted_sphere(
            f"{name}_Stitch{di}",
            radius=0.011 * s,
            scale=(0.55, 0.55, 3.4),
            mat=mat_ink,
            subsurf=0,
            outline=0.0,
            loc=(dx * s, 0.066 * s, 0.095 * s),
            parent=root,
        )

    # 3 sculpted fingers (curled if fist > 0)
    curl = fist * 1.15
    for fi, (fx, fz, flen, fan) in enumerate(
        [(-0.055, 0.175, 0.115, 0.18), (0.0, 0.19, 0.13, 0.0), (0.055, 0.172, 0.11, -0.18)]
    ):
        pts = [
            (fx * s, 0.0, fz * s),
            ((fx + math.sin(fan) * 0.02) * s, -math.sin(curl) * 0.05 * s, (fz + flen * 0.55) * s),
            ((fx + math.sin(fan) * 0.035) * s, -math.sin(curl) * 0.11 * s, (fz + flen * (1.0 - 0.5 * fist)) * s),
        ]
        create_rubber_hose_tube(
            f"{name}_Finger{fi}",
            pts,
            radii=[0.029 * s, 0.027 * s, 0.026 * s],
            mat=mat_glove,
            outline=0.009 * s,
            parent=root,
        )

    # Expressive side thumb
    tx = side * 0.095 * s
    t_pts = [
        (tx * 0.75, -0.01 * s, 0.07 * s),
        (tx * 1.25, -0.04 * s, 0.125 * s),
        (tx * (1.35 - 0.55 * fist), -0.08 * s, 0.155 * s),
    ]
    create_rubber_hose_tube(
        f"{name}_Thumb",
        t_pts,
        radii=[0.031 * s, 0.028 * s, 0.026 * s],
        mat=mat_glove,
        outline=0.009 * s,
        parent=root,
    )
    return root


def create_cartoon_eye(
    name: str,
    mat_sclera: bpy.types.Material,
    mat_pupil: bpy.types.Material,
    mat_lid: bpy.types.Material,
    radius: float = 0.085,
    lid_droop: float = 0.25,  # 0 = wide terror, 0.45 = heavy-lidded Sonny cool
    pupil_scale: float = 0.46,
    loc=(0.0, 0.0, 0.0),
    rot=(0.0, 0.0, 0.0),
    parent=None,
) -> dict[str, bpy.types.Object]:
    """Expressive 1930s cartoon eyeball + glossy pupil + specular catchlight + animatable eyelid."""
    root = create_empty(name, loc=loc, rot=rot, parent=parent)

    sclera = create_sculpted_sphere(
        f"{name}_Sclera",
        radius=radius,
        scale=(0.88, 0.72, 1.15),
        mat=mat_sclera,
        subsurf=1,
        outline=0.009,
        parent=root,
    )
    # Glossy pupil sitting proudly on front (-Y)
    pupil = create_sculpted_sphere(
        f"{name}_Pupil",
        radius=radius * pupil_scale,
        scale=(0.82, 0.45, 1.18),
        mat=mat_pupil,
        subsurf=0,
        outline=0.0,
        loc=(0.0, -radius * 0.62, 0.0),
        parent=root,
    )
    # Crisp white cartoon specular catchlight
    glint_mat = bpy.data.materials.get("Mat_EyeGlint")
    if not glint_mat:
        glint_mat = bpy.data.materials.new("Mat_EyeGlint")
        glint_mat.use_nodes = True
        glint_mat.node_tree.nodes.clear()
        o = glint_mat.node_tree.nodes.new("ShaderNodeOutputMaterial")
        e = glint_mat.node_tree.nodes.new("ShaderNodeEmission")
        e.inputs["Color"].default_value = (1.0, 0.98, 0.94, 1.0)
        e.inputs["Strength"].default_value = 3.2
        glint_mat.node_tree.links.new(e.outputs["Emission"], o.inputs["Surface"])

    create_sculpted_sphere(
        f"{name}_Glint",
        radius=radius * 0.16,
        scale=(0.9, 0.5, 1.1),
        mat=glint_mat,
        subsurf=0,
        outline=0.0,
        loc=(-radius * 0.16, -radius * 0.78, radius * 0.24),
        parent=root,
    )

    # Upper sculpted eyelid cap (rotates around X to open wide in terror or squint in snarl!)
    lid_pivot = create_empty(f"{name}_LidPivot", loc=(0, 0, 0), rot=(lid_droop, 0, 0), parent=root)
    lid_rings = [
        (radius * 0.18, radius * 0.98, radius * 0.84, 0, 0),
        (radius * 0.68, radius * 0.94, radius * 0.82, 0, 0),
        (radius * 1.12, radius * 0.68, radius * 0.62, 0, 0),
        (radius * 1.24, radius * 0.12, radius * 0.12, 0, 0),
    ]
    create_loft_mesh(
        f"{name}_UpperLid",
        lid_rings,
        segments=18,
        mat=mat_lid,
        cap_bottom=False,
        cap_top=True,
        subsurf=1,
        outline=0.008,
        parent=lid_pivot,
    )

    return {"root": root, "sclera": sclera, "pupil": pupil, "lid": lid_pivot}
