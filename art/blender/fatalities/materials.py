"""
1930s Cuphead-Noir NPR-PBR hybrid material library for Blender 5.1.2 EEVEE.

Tuned for dramatic theatrical noir lighting under AgX:
- Rich cel/gouache 3-band shading with deep velvety plum-black shadows (never flat sitcom lighting)
- Crisp backface-culled inverted-hull hand-inked outlines
- Deep, dark, wet, mirror-glossy venous-to-arterial cinema blood (ZERO neon emission!)
- Organic feathered alpha blood pool shader with wet specular reflections
"""

from __future__ import annotations

import os
import bpy


def hex_to_linear(hex_str: str) -> tuple[float, float, float, float]:
    h = hex_str.lstrip("#")
    r = int(h[0:2], 16) / 255.0
    g = int(h[2:4], 16) / 255.0
    b = int(h[4:6], 16) / 255.0

    def s2l(c: float) -> float:
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

    return (s2l(r), s2l(g), s2l(b), 1.0)


def load_image(path: str) -> bpy.types.Image:
    abs_path = os.path.abspath(path)
    for img in bpy.data.images:
        if os.path.abspath(bpy.path.abspath(img.filepath)) == abs_path:
            return img
    return bpy.data.images.load(abs_path)


def get_ink_outline_material(name: str = "Mat_InkOutline") -> bpy.types.Material:
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.use_backface_culling = True
    mat.use_backface_culling_shadow = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    nodes.clear()
    out = nodes.new("ShaderNodeOutputMaterial")
    emit = nodes.new("ShaderNodeEmission")
    emit.inputs["Color"].default_value = (0.005, 0.003, 0.004, 1.0)
    emit.inputs["Strength"].default_value = 1.0
    links.new(emit.outputs["Emission"], out.inputs["Surface"])
    return mat


def make_toon_material(
    name: str,
    base_hex: str | None = None,
    tex_path: str | None = None,
    roughness: float = 0.55,
    metallic: float = 0.0,
    cel_blend: float = 0.55,
    rim_tint: tuple[float, float, float] = (0.85, 0.06, 0.08),
    rim_strength: float = 0.28,
    bump_strength: float = 0.05,
    coat_weight: float = 0.0,
    emission_strength: float = 0.0,
) -> bpy.types.Material:
    """
    Noir-Cinema 1930s Cuphead-in-3D shader:
    - Uses Principled BSDF -> ShaderToRGB -> high-contrast noir 3-band gouache ramp
    - Mixes smoothly with physical PBR so dramatic spotlight shadows, rim lights, leather,
      chrome, and specular glints feel deeply cinematic and volumetric!
    """
    if name in bpy.data.materials:
        return bpy.data.materials[name]

    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    nodes.clear()

    out = nodes.new("ShaderNodeOutputMaterial")
    out.location = (920, 0)

    if tex_path and os.path.exists(tex_path):
        tc = nodes.new("ShaderNodeTexCoord")
        tc.location = (-760, 120)
        tex = nodes.new("ShaderNodeTexImage")
        tex.location = (-500, 120)
        tex.image = load_image(tex_path)
        links.new(tc.outputs["UV"], tex.inputs["Vector"])
        base_out = tex.outputs["Color"]
    else:
        col = nodes.new("ShaderNodeRGB")
        col.location = (-500, 120)
        col.outputs["Color"].default_value = hex_to_linear(base_hex or "#d8c4a0")
        base_out = col.outputs["Color"]

    bump_out = None
    if bump_strength > 0.001:
        tc_b = nodes.new("ShaderNodeTexCoord")
        tc_b.location = (-760, -220)
        noise = nodes.new("ShaderNodeTexNoise")
        noise.location = (-520, -220)
        noise.inputs["Scale"].default_value = 32.0
        noise.inputs["Detail"].default_value = 4.0
        noise.inputs["Roughness"].default_value = 0.68
        links.new(tc_b.outputs["Object"], noise.inputs["Vector"])
        bump = nodes.new("ShaderNodeBump")
        bump.location = (-280, -220)
        bump.inputs["Strength"].default_value = bump_strength
        bump.inputs["Distance"].default_value = 0.006
        links.new(noise.outputs["Fac"], bump.inputs["Height"])
        bump_out = bump.outputs["Normal"]

    # Lighting probe BSDF
    light_bsdf = nodes.new("ShaderNodeBsdfPrincipled")
    light_bsdf.location = (-220, 260)
    light_bsdf.inputs["Base Color"].default_value = (1.0, 1.0, 1.0, 1.0)
    light_bsdf.inputs["Roughness"].default_value = max(0.35, roughness)
    light_bsdf.inputs["Specular IOR Level"].default_value = 0.22
    if bump_out:
        links.new(bump_out, light_bsdf.inputs["Normal"])

    s2rgb = nodes.new("ShaderNodeShaderToRGB")
    s2rgb.location = (50, 260)
    links.new(light_bsdf.outputs["BSDF"], s2rgb.inputs["Shader"])

    # High-contrast noir cel ramp: deep dramatic shadows, warm sculptural midtone, crisp spotlight edge!
    ramp = nodes.new("ShaderNodeValToRGB")
    ramp.location = (240, 260)
    cr = ramp.color_ramp
    cr.interpolation = "EASE"
    cr.elements[0].position = 0.04
    cr.elements[0].color = (0.06, 0.04, 0.06, 1.0)  # deep moody noir shadow
    cr.elements[1].position = 0.34
    cr.elements[1].color = (0.62, 0.56, 0.54, 1.0)  # rich warm shadow-midtone
    e2 = cr.elements.new(0.72)
    e2.color = (1.08, 1.02, 0.94, 1.0)  # warm tungsten spotlight highlight
    links.new(s2rgb.outputs["Color"], ramp.inputs["Fac"])

    mul = nodes.new("ShaderNodeMix")
    mul.data_type = "RGBA"
    mul.blend_type = "MULTIPLY"
    mul.inputs["Factor"].default_value = 1.0
    mul.location = (470, 180)
    links.new(base_out, mul.inputs["A"])
    links.new(ramp.outputs["Color"], mul.inputs["B"])

    # Tight crimson rim edge catching stage backlight
    lw = nodes.new("ShaderNodeLayerWeight")
    lw.location = (50, -40)
    lw.inputs["Blend"].default_value = 0.25
    rim_ramp = nodes.new("ShaderNodeValToRGB")
    rim_ramp.location = (240, -40)
    rim_ramp.color_ramp.elements[0].position = 0.68
    rim_ramp.color_ramp.elements[0].color = (0.0, 0.0, 0.0, 1.0)
    rim_ramp.color_ramp.elements[1].position = 0.90
    rim_ramp.color_ramp.elements[1].color = (
        rim_tint[0] * rim_strength,
        rim_tint[1] * rim_strength,
        rim_tint[2] * rim_strength,
        1.0,
    )
    links.new(lw.outputs["Facing"], rim_ramp.inputs["Fac"])

    add_rim = nodes.new("ShaderNodeMix")
    add_rim.data_type = "RGBA"
    add_rim.blend_type = "ADD"
    add_rim.inputs["Factor"].default_value = 1.0
    add_rim.location = (640, 140)
    links.new(mul.outputs["Result"], add_rim.inputs["A"])
    links.new(rim_ramp.outputs["Color"], add_rim.inputs["B"])

    toon_emit = nodes.new("ShaderNodeEmission")
    toon_emit.location = (640, 290)
    toon_emit.inputs["Strength"].default_value = 1.0 + emission_strength
    links.new(add_rim.outputs["Result"], toon_emit.inputs["Color"])

    # Physical PBR layer for rich lighting depth, metallic shine & clearcoat
    pbr = nodes.new("ShaderNodeBsdfPrincipled")
    pbr.location = (240, -240)
    pbr.inputs["Roughness"].default_value = roughness
    pbr.inputs["Metallic"].default_value = metallic
    pbr.inputs["Coat Weight"].default_value = coat_weight
    pbr.inputs["Coat Roughness"].default_value = 0.08
    if emission_strength > 0.0:
        pbr.inputs["Emission Strength"].default_value = emission_strength
        links.new(base_out, pbr.inputs["Emission Color"])
    links.new(base_out, pbr.inputs["Base Color"])
    if bump_out:
        links.new(bump_out, pbr.inputs["Normal"])

    mix_s = nodes.new("ShaderNodeMixShader")
    mix_s.location = (770, 40)
    mix_s.inputs["Fac"].default_value = cel_blend
    links.new(pbr.outputs["BSDF"], mix_s.inputs[1])
    links.new(toon_emit.outputs["Emission"], mix_s.inputs[2])
    links.new(mix_s.outputs["Shader"], out.inputs["Surface"])

    return mat


def make_blood_material(name: str = "Mat_ArterialBlood", dark: bool = False) -> bpy.types.Material:
    """
    Visceral, deep, mirror-wet cinema arterial blood.
    ZERO neon emission! Deep dark crimson albedo + razor-sharp glossy clearcoat catches
    dramatic overhead white/amber highlights and crimson rim glints.
    """
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    nodes.clear()

    out = nodes.new("ShaderNodeOutputMaterial")
    pbr = nodes.new("ShaderNodeBsdfPrincipled")

    if dark:
        # Deep dark venous crimson for thick floor pool & coagulated gore
        pbr.inputs["Base Color"].default_value = (0.048, 0.0015, 0.0022, 1.0)
        pbr.inputs["Roughness"].default_value = 0.035
    else:
        # Rich oxygenated dark crimson for airborne arterial spray & glistening splatters
        pbr.inputs["Base Color"].default_value = (0.14, 0.003, 0.004, 1.0)
        pbr.inputs["Roughness"].default_value = 0.045

    pbr.inputs["Metallic"].default_value = 0.0
    pbr.inputs["Specular IOR Level"].default_value = 0.92
    pbr.inputs["IOR"].default_value = 1.38
    pbr.inputs["Coat Weight"].default_value = 1.0
    pbr.inputs["Coat Roughness"].default_value = 0.018
    pbr.inputs["Subsurface Weight"].default_value = 0.0

    # Organic liquid surface ripple
    tc = nodes.new("ShaderNodeTexCoord")
    noise = nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 9.0
    noise.inputs["Detail"].default_value = 4.0
    bump = nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.10
    bump.inputs["Distance"].default_value = 0.008
    links.new(tc.outputs["Object"], noise.inputs["Vector"])
    links.new(noise.outputs["Fac"], bump.inputs["Height"])
    links.new(bump.outputs["Normal"], pbr.inputs["Normal"])

    links.new(pbr.outputs["BSDF"], out.inputs["Surface"])
    return mat


def make_blood_pool_material(name: str = "Mat_WetBloodPool") -> bpy.types.Material:
    """
    Organic, jagged-edged glossy floor blood pool with procedural splatter droplets around
    the rim and deep venous dark-crimson center (no flat cookie-cutter red disc!).
    """
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    nodes.clear()

    out = nodes.new("ShaderNodeOutputMaterial")
    pbr = nodes.new("ShaderNodeBsdfPrincipled")

    tc = nodes.new("ShaderNodeTexCoord")
    # Radial distance from center of object UV (0.5, 0.5)
    sub = nodes.new("ShaderNodeVectorMath")
    sub.operation = "SUBTRACT"
    sub.inputs[1].default_value = (0.5, 0.5, 0.0)
    links.new(tc.outputs["UV"], sub.inputs[0])

    length = nodes.new("ShaderNodeVectorMath")
    length.operation = "LENGTH"
    links.new(sub.outputs["Vector"], length.inputs[0])

    # Organic splatter edge distortion noise
    noise = nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 7.5
    noise.inputs["Detail"].default_value = 6.0
    noise.inputs["Roughness"].default_value = 0.65
    links.new(tc.outputs["UV"], noise.inputs["Vector"])

    # Combine radial distance + splatter distortion
    mul_n = nodes.new("ShaderNodeMath")
    mul_n.operation = "MULTIPLY"
    mul_n.inputs[1].default_value = 0.24
    links.new(noise.outputs["Fac"], mul_n.inputs[0])

    add_r = nodes.new("ShaderNodeMath")
    add_r.operation = "ADD"
    links.new(length.outputs["Value"], add_r.inputs[0])
    links.new(mul_n.outputs["Value"], add_r.inputs[1])

    # Crisp wet-edge alpha mask (opaque deep crimson center -> jagged wet edge -> transparent floor)
    alpha_ramp = nodes.new("ShaderNodeValToRGB")
    alpha_ramp.color_ramp.elements[0].position = 0.44
    alpha_ramp.color_ramp.elements[0].color = (1.0, 1.0, 1.0, 1.0)
    alpha_ramp.color_ramp.elements[1].position = 0.49
    alpha_ramp.color_ramp.elements[1].color = (0.0, 0.0, 0.0, 1.0)
    links.new(add_r.outputs["Value"], alpha_ramp.inputs["Fac"])

    # Color gradient: nearly black-crimson thick center -> deep bloody crimson rim
    col_ramp = nodes.new("ShaderNodeValToRGB")
    col_ramp.color_ramp.elements[0].position = 0.16
    col_ramp.color_ramp.elements[0].color = (0.032, 0.001, 0.0015, 1.0)
    col_ramp.color_ramp.elements[1].position = 0.46
    col_ramp.color_ramp.elements[1].color = (0.14, 0.003, 0.004, 1.0)
    links.new(add_r.outputs["Value"], col_ramp.inputs["Fac"])

    # Subtle liquid ripple bump
    bump = nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.07
    bump.inputs["Distance"].default_value = 0.004
    links.new(noise.outputs["Fac"], bump.inputs["Height"])

    links.new(col_ramp.outputs["Color"], pbr.inputs["Base Color"])
    links.new(alpha_ramp.outputs["Color"], pbr.inputs["Alpha"])
    links.new(bump.outputs["Normal"], pbr.inputs["Normal"])
    pbr.inputs["Roughness"].default_value = 0.09
    pbr.inputs["Specular IOR Level"].default_value = 0.72
    pbr.inputs["Coat Weight"].default_value = 0.85
    pbr.inputs["Coat Roughness"].default_value = 0.08

    links.new(pbr.outputs["BSDF"], out.inputs["Surface"])
    return mat


def make_bone_material(name: str = "Mat_WetBone") -> bpy.types.Material:
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    nodes.clear()

    out = nodes.new("ShaderNodeOutputMaterial")
    pbr = nodes.new("ShaderNodeBsdfPrincipled")
    tc = nodes.new("ShaderNodeTexCoord")
    noise = nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 6.0
    noise.inputs["Detail"].default_value = 5.0

    ramp = nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.34
    ramp.color_ramp.elements[0].color = (0.12, 0.003, 0.004, 1.0)  # dark wet blood smear
    ramp.color_ramp.elements[1].position = 0.56
    ramp.color_ramp.elements[1].color = (0.82, 0.72, 0.54, 1.0)  # warm antique ivory bone
    links.new(tc.outputs["Object"], noise.inputs["Vector"])
    links.new(noise.outputs["Fac"], ramp.inputs["Fac"])
    links.new(ramp.outputs["Color"], pbr.inputs["Base Color"])

    pbr.inputs["Roughness"].default_value = 0.16
    pbr.inputs["Coat Weight"].default_value = 0.9
    pbr.inputs["Coat Roughness"].default_value = 0.04
    links.new(pbr.outputs["BSDF"], out.inputs["Surface"])
    return mat


def make_eye_material(name: str, iris_hex: str = "#ffffff", emissive: float = 0.08) -> bpy.types.Material:
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    nodes.clear()
    out = nodes.new("ShaderNodeOutputMaterial")
    pbr = nodes.new("ShaderNodeBsdfPrincipled")
    c = hex_to_linear(iris_hex)
    pbr.inputs["Base Color"].default_value = c
    pbr.inputs["Emission Color"].default_value = c
    pbr.inputs["Emission Strength"].default_value = emissive
    pbr.inputs["Roughness"].default_value = 0.05
    pbr.inputs["Coat Weight"].default_value = 1.0
    pbr.inputs["Coat Roughness"].default_value = 0.02
    links.new(pbr.outputs["BSDF"], out.inputs["Surface"])
    return mat


def make_emissive_material(name: str, hex_str: str, strength: float = 5.0) -> bpy.types.Material:
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    nodes.clear()
    out = nodes.new("ShaderNodeOutputMaterial")
    emit = nodes.new("ShaderNodeEmission")
    emit.inputs["Color"].default_value = hex_to_linear(hex_str)
    emit.inputs["Strength"].default_value = strength
    links.new(emit.outputs["Emission"], out.inputs["Surface"])
    return mat


def make_backdrop_material(name: str, image_path: str, brightness: float = 0.28) -> bpy.types.Material:
    """Moody noir-lit theatrical cyclorama showing the painted 1930s venue in atmospheric depth."""
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    nodes.clear()

    out = nodes.new("ShaderNodeOutputMaterial")
    tc = nodes.new("ShaderNodeTexCoord")
    tex = nodes.new("ShaderNodeTexImage")
    tex.image = load_image(image_path)
    tex.extension = "EXTEND"

    # Slight warm sepia-noir grading so the background sits gracefully behind hero characters
    hsv = nodes.new("ShaderNodeHueSaturation")
    hsv.inputs["Saturation"].default_value = 0.85
    hsv.inputs["Value"].default_value = 0.85

    emit = nodes.new("ShaderNodeEmission")
    emit.inputs["Strength"].default_value = brightness

    links.new(tc.outputs["UV"], tex.inputs["Vector"])
    links.new(tex.outputs["Color"], hsv.inputs["Color"])
    links.new(hsv.outputs["Color"], emit.inputs["Color"])
    links.new(emit.outputs["Emission"], out.inputs["Surface"])
    return mat


def make_floor_material(name: str, tex_path: str, repeat: float = 6.0, roughness: float = 0.24) -> bpy.types.Material:
    """Moody, darkened glossy noir floor with radial vignette falloff into darkness at edges."""
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    nodes.clear()

    out = nodes.new("ShaderNodeOutputMaterial")
    tc = nodes.new("ShaderNodeTexCoord")
    mapping = nodes.new("ShaderNodeMapping")
    mapping.inputs["Scale"].default_value = (repeat, repeat, 1.0)
    tex = nodes.new("ShaderNodeTexImage")
    tex.image = load_image(tex_path)

    # Darken floor albedo so it feels like a smoky 1930s speakeasy (never blown-out white!)
    hsv = nodes.new("ShaderNodeHueSaturation")
    hsv.inputs["Value"].default_value = 0.38
    hsv.inputs["Saturation"].default_value = 0.85

    pbr = nodes.new("ShaderNodeBsdfPrincipled")
    pbr.inputs["Roughness"].default_value = roughness
    pbr.inputs["Specular IOR Level"].default_value = 0.55
    pbr.inputs["Coat Weight"].default_value = 0.35
    pbr.inputs["Coat Roughness"].default_value = 0.18

    links.new(tc.outputs["UV"], mapping.inputs["Vector"])
    links.new(mapping.outputs["Vector"], tex.inputs["Vector"])
    links.new(tex.outputs["Color"], hsv.inputs["Color"])
    links.new(hsv.outputs["Color"], pbr.inputs["Base Color"])
    links.new(pbr.outputs["BSDF"], out.inputs["Surface"])
    return mat


def apply_ink_outline(obj: bpy.types.Object, thickness: float = 0.014) -> None:
    if obj.type != "MESH":
        return
    ink_mat = get_ink_outline_material()
    if len(obj.data.materials) == 0:
        return
    if ink_mat.name not in [m.name for m in obj.data.materials if m]:
        obj.data.materials.append(ink_mat)
    ink_idx = [m.name for m in obj.data.materials if m].index(ink_mat.name)

    mod = obj.modifiers.new(name="InkOutline", type="SOLIDIFY")
    mod.thickness = -thickness
    mod.offset = 1.0
    mod.use_flip_normals = True
    mod.material_offset = ink_idx
    mod.use_rim = False
    mod.thickness_clamp = 1.5
