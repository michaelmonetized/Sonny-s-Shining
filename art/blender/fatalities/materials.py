"""
AAA 1930s Cuphead-Noir Ink-and-Paint material & compositor library for Blender 5.1.2 EEVEE.

Key AAA Lookdev Architecture (resolving all Round 1 council findings):
- TRUE 1930s graphic gouache cel shading (ZERO glossy 1998 plastic-toy PBR bleed!):
  Principled lighting probe -> ShaderToRGB -> crisp 3-band stepped gouache ramp with
  lifted velvety plum-charcoal shadows (so dark bosses NEVER crush into #000000 voids) +
  Ambient Occlusion crevice ink shading + graphic directional rim edge.
- Progressive animated blood-splatter overlay (`splatter_val` Value node driven per frame)
  so Sonny's gloves, bowling shirt, cheek, and weapons visibly catch wet arterial spray.
- Fixed-quad shader-animated wet blood pool (NO UV stretching!) with multi-octave FBM edges,
  satellite droplets, dark meniscus rim, and ZERO blinding white spotlight reflection orb!
- Blender 5.1 Compositor (`scene.compositing_node_group`): subtle Bloom halation + per-boss
  filmic Color Balance (Lift/Gamma/Gain) unifying characters, props, and painted backdrops.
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
    # Rich vintage India-ink brown-black (never dead sterile digital zero)
    emit.inputs["Color"].default_value = (0.010, 0.006, 0.008, 1.0)
    emit.inputs["Strength"].default_value = 1.0
    links.new(emit.outputs["Emission"], out.inputs["Surface"])
    return mat


def make_toon_material(
    name: str,
    base_hex: str | None = None,
    tex_path: str | None = None,
    roughness: float = 0.65,
    metallic: float = 0.0,
    cel_blend: float = 0.94,
    rim_tint: tuple[float, float, float] = (0.95, 0.22, 0.20),
    rim_strength: float = 0.34,
    bump_strength: float = 0.025,
    coat_weight: float = 0.0,
    emission_strength: float = 0.0,
    shadow_tint: tuple[float, float, float] = (0.24, 0.17, 0.26),
    spec_step: float = 0.0,
    splatter_group: str | None = None,
) -> bpy.types.Material:
    """
    True 1930s Cuphead / Fleischer graphic gouache cel shader:
    - Crisp 3-band stepped gouache color ramp (lifted plum shadow / rich flat midtone / warm key highlight)
    - Ambient Occlusion crevice ink darkening for authentic hand-painted depth
    - Hard-edged painted rim light (stronger on dark characters for unmistakable silhouette pop)
    - Optional graphic hard-edged specular glint band (metals, glass, glossy shoes/noses)
    - Optional animated progressive blood-splatter overlay (`splatter_group` stores the Value node)
    """
    if name in bpy.data.materials:
        return bpy.data.materials[name]

    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    nodes.clear()

    out = nodes.new("ShaderNodeOutputMaterial")
    out.location = (1120, 0)

    if tex_path and os.path.exists(tex_path):
        tc = nodes.new("ShaderNodeTexCoord")
        tc.location = (-860, 140)
        tex = nodes.new("ShaderNodeTexImage")
        tex.location = (-600, 140)
        tex.image = load_image(tex_path)
        links.new(tc.outputs["UV"], tex.inputs["Vector"])
        base_out = tex.outputs["Color"]
    else:
        col = nodes.new("ShaderNodeRGB")
        col.location = (-600, 140)
        col.outputs["Color"].default_value = hex_to_linear(base_hex or "#d8c4a0")
        base_out = col.outputs["Color"]

    # Optional progressive animated blood splatter overlay (for Sonny's shirt, gloves, cheek, weapons, bosses!)
    if splatter_group:
        tc_sp = nodes.new("ShaderNodeTexCoord")
        tc_sp.location = (-860, 420)
        sp_noise1 = nodes.new("ShaderNodeTexNoise")
        sp_noise1.location = (-640, 440)
        sp_noise1.inputs["Scale"].default_value = 16.0
        sp_noise1.inputs["Detail"].default_value = 6.0
        sp_noise1.inputs["Roughness"].default_value = 0.58
        links.new(tc_sp.outputs["Object"], sp_noise1.inputs["Vector"])

        sp_val = nodes.new("ShaderNodeValue")
        sp_val.name = "SplatterAmount"
        sp_val.label = splatter_group
        sp_val.outputs[0].default_value = 0.0
        sp_val.location = (-640, 290)

        # Tasteful artistic crimson splatter flecks (preserves character costumes & lettering!)
        is_sonny = splatter_group in ("sonny_body", "sonny_cheek")
        sp_mul = nodes.new("ShaderNodeMath")
        sp_mul.operation = "MULTIPLY"
        sp_mul.inputs[1].default_value = 0.14 if is_sonny else 0.17
        links.new(sp_val.outputs[0], sp_mul.inputs[0])

        sp_sub = nodes.new("ShaderNodeMath")
        sp_sub.operation = "SUBTRACT"
        sp_sub.inputs[0].default_value = 0.85 if is_sonny else 0.82
        links.new(sp_mul.outputs["Value"], sp_sub.inputs[1])

        sp_gt = nodes.new("ShaderNodeMath")
        sp_gt.operation = "GREATER_THAN"
        links.new(sp_noise1.outputs["Fac"], sp_gt.inputs[0])
        links.new(sp_sub.outputs["Value"], sp_gt.inputs[1])

        # Gate completely off when SplatterAmount <= 0.005
        sp_gate = nodes.new("ShaderNodeMath")
        sp_gate.operation = "GREATER_THAN"
        sp_gate.inputs[1].default_value = 0.005
        links.new(sp_val.outputs[0], sp_gate.inputs[0])

        sp_mask = nodes.new("ShaderNodeMath")
        sp_mask.operation = "MULTIPLY"
        links.new(sp_gt.outputs["Value"], sp_mask.inputs[0])
        links.new(sp_gate.outputs["Value"], sp_mask.inputs[1])

        sp_mix = nodes.new("ShaderNodeMix")
        sp_mix.data_type = "RGBA"
        sp_mix.inputs["B"].default_value = (0.24, 0.006, 0.010, 1.0)  # deep crimson splatter
        links.new(sp_mask.outputs["Value"], sp_mix.inputs["Factor"])
        links.new(base_out, sp_mix.inputs["A"])
        base_out = sp_mix.outputs["Result"]

    # Subtle hand-painted gouache paper grain bump (never plastic orange-peel)
    bump_out = None
    if bump_strength > 0.001:
        tc_b = nodes.new("ShaderNodeTexCoord")
        tc_b.location = (-860, -240)
        noise = nodes.new("ShaderNodeTexNoise")
        noise.location = (-620, -240)
        noise.inputs["Scale"].default_value = 42.0
        noise.inputs["Detail"].default_value = 3.0
        noise.inputs["Roughness"].default_value = 0.65
        links.new(tc_b.outputs["Object"], noise.inputs["Vector"])
        bump = nodes.new("ShaderNodeBump")
        bump.location = (-380, -240)
        bump.inputs["Strength"].default_value = bump_strength
        bump.inputs["Distance"].default_value = 0.003
        links.new(noise.outputs["Fac"], bump.inputs["Height"])
        bump_out = bump.outputs["Normal"]

    # Matte diffuse lighting probe (pure Lambertian -> clean, graphic shadow terminator!)
    light_bsdf = nodes.new("ShaderNodeBsdfDiffuse")
    light_bsdf.location = (-280, 260)
    light_bsdf.inputs["Color"].default_value = (1.0, 1.0, 1.0, 1.0)
    light_bsdf.inputs["Roughness"].default_value = 0.0
    if bump_out:
        links.new(bump_out, light_bsdf.inputs["Normal"])

    s2rgb = nodes.new("ShaderNodeShaderToRGB")
    s2rgb.location = (-40, 260)
    links.new(light_bsdf.outputs["BSDF"], s2rgb.inputs["Shader"])

    # Crisp 3-band 1930s gouache cel ramp (tight stepped breaks, lifted velvety shadow!)
    ramp = nodes.new("ShaderNodeValToRGB")
    ramp.location = (180, 280)
    cr = ramp.color_ramp
    cr.interpolation = "LINEAR"
    cr.elements[0].position = 0.07
    cr.elements[0].color = (shadow_tint[0], shadow_tint[1], shadow_tint[2], 1.0)
    cr.elements[1].position = 0.13
    cr.elements[1].color = (0.86, 0.83, 0.80, 1.0)
    e2 = cr.elements.new(0.46)
    e2.color = (0.94, 0.91, 0.86, 1.0)
    e3 = cr.elements.new(0.54)
    e3.color = (1.16, 1.11, 1.02, 1.0)
    links.new(s2rgb.outputs["Color"], ramp.inputs["Fac"])

    # Ambient Occlusion crevice ink tint (gives sculptural 1930s hand-shaded joint depth!)
    ao = nodes.new("ShaderNodeAmbientOcclusion")
    ao.samples = 4
    ao.inputs["Distance"].default_value = 0.18
    ao.location = (-40, 60)
    ao_ramp = nodes.new("ShaderNodeValToRGB")
    ao_ramp.location = (180, 60)
    ao_ramp.color_ramp.elements[0].position = 0.25
    ao_ramp.color_ramp.elements[0].color = (0.58, 0.50, 0.56, 1.0)
    ao_ramp.color_ramp.elements[1].position = 0.82
    ao_ramp.color_ramp.elements[1].color = (1.0, 1.0, 1.0, 1.0)
    links.new(ao.outputs["AO"], ao_ramp.inputs["Fac"])

    mul_ao = nodes.new("ShaderNodeMix")
    mul_ao.data_type = "RGBA"
    mul_ao.blend_type = "MULTIPLY"
    mul_ao.inputs["Factor"].default_value = 1.0
    mul_ao.location = (410, 220)
    links.new(ramp.outputs["Color"], mul_ao.inputs["A"])
    links.new(ao_ramp.outputs["Color"], mul_ao.inputs["B"])

    mul = nodes.new("ShaderNodeMix")
    mul.data_type = "RGBA"
    mul.blend_type = "MULTIPLY"
    mul.inputs["Factor"].default_value = 1.0
    mul.location = (580, 190)
    links.new(base_out, mul.inputs["A"])
    links.new(mul_ao.outputs["Result"], mul.inputs["B"])

    # Hard-edged graphic painted rim edge catching dramatic backlight
    lw = nodes.new("ShaderNodeLayerWeight")
    lw.location = (-40, -110)
    lw.inputs["Blend"].default_value = 0.30
    rim_ramp = nodes.new("ShaderNodeValToRGB")
    rim_ramp.location = (180, -110)
    rim_ramp.color_ramp.interpolation = "LINEAR"
    rim_ramp.color_ramp.elements[0].position = 0.66
    rim_ramp.color_ramp.elements[0].color = (0.0, 0.0, 0.0, 1.0)
    rim_ramp.color_ramp.elements[1].position = 0.76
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
    add_rim.location = (740, 160)
    links.new(mul.outputs["Result"], add_rim.inputs["A"])
    links.new(rim_ramp.outputs["Color"], add_rim.inputs["B"])

    final_col = add_rim.outputs["Result"]

    # Optional crisp cel-specular highlight band (metals, glass, shiny eyes/noses/patent shoes)
    if spec_step > 0.01 or metallic > 0.45 or coat_weight > 0.45:
        spec_strength = spec_step if spec_step > 0.01 else (0.55 if metallic > 0.45 else 0.32)
        g_bsdf = nodes.new("ShaderNodeBsdfGlossy")
        g_bsdf.inputs["Roughness"].default_value = max(0.08, roughness * 0.45)
        g_s2rgb = nodes.new("ShaderNodeShaderToRGB")
        links.new(g_bsdf.outputs["BSDF"], g_s2rgb.inputs["Shader"])
        sp_ramp = nodes.new("ShaderNodeValToRGB")
        sp_ramp.color_ramp.interpolation = "LINEAR"
        sp_ramp.color_ramp.elements[0].position = 0.56
        sp_ramp.color_ramp.elements[0].color = (0.0, 0.0, 0.0, 1.0)
        sp_ramp.color_ramp.elements[1].position = 0.64
        sp_ramp.color_ramp.elements[1].color = (
            spec_strength,
            spec_strength * 0.96,
            spec_strength * 0.88,
            1.0,
        )
        links.new(g_s2rgb.outputs["Color"], sp_ramp.inputs["Fac"])
        add_sp = nodes.new("ShaderNodeMix")
        add_sp.data_type = "RGBA"
        add_sp.blend_type = "ADD"
        add_sp.inputs["Factor"].default_value = 1.0
        links.new(final_col, add_sp.inputs["A"])
        links.new(sp_ramp.outputs["Color"], add_sp.inputs["B"])
        final_col = add_sp.outputs["Result"]

    toon_emit = nodes.new("ShaderNodeEmission")
    toon_emit.location = (860, 200)
    toon_emit.inputs["Strength"].default_value = 1.0 + emission_strength
    links.new(final_col, toon_emit.inputs["Color"])

    if cel_blend >= 0.92 and metallic < 0.5:
        # Pure 1930s graphic cel shader (ZERO plastic PBR sheen!)
        links.new(toon_emit.outputs["Emission"], out.inputs["Surface"])
    else:
        # Metallic/glass props keep subtle physical environment reflections blended cleanly with cel bands
        pbr = nodes.new("ShaderNodeBsdfPrincipled")
        pbr.location = (520, -240)
        pbr.inputs["Roughness"].default_value = roughness
        pbr.inputs["Metallic"].default_value = metallic
        pbr.inputs["Coat Weight"].default_value = min(0.45, coat_weight)
        pbr.inputs["Coat Roughness"].default_value = 0.14
        if emission_strength > 0.0:
            pbr.inputs["Emission Strength"].default_value = emission_strength
            links.new(base_out, pbr.inputs["Emission Color"])
        links.new(base_out, pbr.inputs["Base Color"])
        if bump_out:
            links.new(bump_out, pbr.inputs["Normal"])

        mix_s = nodes.new("ShaderNodeMixShader")
        mix_s.location = (980, 40)
        mix_s.inputs["Fac"].default_value = cel_blend
        links.new(pbr.outputs["BSDF"], mix_s.inputs[1])
        links.new(toon_emit.outputs["Emission"], mix_s.inputs[2])
        links.new(mix_s.outputs["Shader"], out.inputs["Surface"])

    return mat


def make_blood_material(name: str = "Mat_ArterialBlood", dark: bool = False) -> bpy.types.Material:
    """
    Stylized 1930s Cuphead-Noir arterial cinema blood:
    Rich deep venous-to-arterial crimson with crisp graphic cel shading + sharp specular
    cel highlight crescent (reads vividly on phone screens AND against Charlie's red shell!).
    """
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    nodes.clear()

    out = nodes.new("ShaderNodeOutputMaterial")
    diff = nodes.new("ShaderNodeBsdfDiffuse")
    diff.inputs["Color"].default_value = (1.0, 1.0, 1.0, 1.0)
    s2rgb = nodes.new("ShaderNodeShaderToRGB")
    links.new(diff.outputs["BSDF"], s2rgb.inputs["Shader"])

    ramp = nodes.new("ShaderNodeValToRGB")
    cr = ramp.color_ramp
    cr.interpolation = "LINEAR"
    if dark:
        cr.elements[0].position = 0.12
        cr.elements[0].color = (0.040, 0.002, 0.005, 1.0)  # dark maroon core
        cr.elements[1].position = 0.24
        cr.elements[1].color = (0.17, 0.007, 0.011, 1.0)   # rich dark venous red
        e2 = cr.elements.new(0.80)
        e2.color = (0.38, 0.025, 0.032, 1.0)               # crisp dark-crimson wet highlight
    else:
        cr.elements[0].position = 0.12
        cr.elements[0].color = (0.065, 0.003, 0.007, 1.0)  # deep crimson shadow
        cr.elements[1].position = 0.24
        cr.elements[1].color = (0.28, 0.010, 0.016, 1.0)   # vivid 1930s cinema crimson
        e2 = cr.elements.new(0.78)
        e2.color = (0.56, 0.035, 0.042, 1.0)               # rich glossy crimson highlight (NEVER pastel pink!)
    links.new(s2rgb.outputs["Color"], ramp.inputs["Fac"])

    emit = nodes.new("ShaderNodeEmission")
    emit.inputs["Strength"].default_value = 1.0
    links.new(ramp.outputs["Color"], emit.inputs["Color"])
    links.new(emit.outputs["Emission"], out.inputs["Surface"])
    return mat


def make_blood_pool_material(name: str = "Mat_WetBloodPool") -> bpy.types.Material:
    """
    Fixed-quad shader-animated organic floor blood pool:
    - Animated `PoolRadius` Value node grows the pool organically across the floor WITHOUT stretching UVs!
    - Multi-octave FBM splatters + crisp dark ink meniscus rim + painted wet-sheen crescent waves.
    - ZERO mirror specular light-orb artifact!
    """
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    nodes.clear()

    out = nodes.new("ShaderNodeOutputMaterial")
    tc = nodes.new("ShaderNodeTexCoord")

    # Radial distance from UV center (0.5, 0.5) in [0..0.707]
    sub = nodes.new("ShaderNodeVectorMath")
    sub.operation = "SUBTRACT"
    sub.inputs[1].default_value = (0.5, 0.5, 0.0)
    links.new(tc.outputs["UV"], sub.inputs[0])

    length = nodes.new("ShaderNodeVectorMath")
    length.operation = "LENGTH"
    links.new(sub.outputs["Vector"], length.inputs[0])

    # Organic splatter distortion noise
    noise = nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 5.5
    noise.inputs["Detail"].default_value = 7.0
    noise.inputs["Roughness"].default_value = 0.62
    links.new(tc.outputs["UV"], noise.inputs["Vector"])

    # Fine satellite splatter droplets around perimeter
    vor = nodes.new("ShaderNodeTexVoronoi")
    vor.inputs["Scale"].default_value = 16.0
    links.new(tc.outputs["UV"], vor.inputs["Vector"])

    mul_n = nodes.new("ShaderNodeMath")
    mul_n.operation = "MULTIPLY"
    mul_n.inputs[1].default_value = 0.16
    links.new(noise.outputs["Fac"], mul_n.inputs[0])

    # Effective distorted distance
    eff_r = nodes.new("ShaderNodeMath")
    eff_r.operation = "ADD"
    links.new(length.outputs["Value"], eff_r.inputs[0])
    links.new(mul_n.outputs["Value"], eff_r.inputs[1])

    # Animated PoolRadius Value node (0.0 -> 0.52)
    rad_val = nodes.new("ShaderNodeValue")
    rad_val.name = "PoolRadius"
    rad_val.outputs[0].default_value = 0.001

    # Normalized r / PoolRadius -> inside pool <= 1.0
    norm_r = nodes.new("ShaderNodeMath")
    norm_r.operation = "DIVIDE"
    links.new(eff_r.outputs["Value"], norm_r.inputs[0])
    links.new(rad_val.outputs[0], norm_r.inputs[1])

    # Crisp inked edge alpha mask (razor-clean wet puddle border!)
    alpha_ramp = nodes.new("ShaderNodeValToRGB")
    alpha_ramp.color_ramp.interpolation = "LINEAR"
    alpha_ramp.color_ramp.elements[0].position = 0.972
    alpha_ramp.color_ramp.elements[0].color = (1.0, 1.0, 1.0, 1.0)
    alpha_ramp.color_ramp.elements[1].position = 0.996
    alpha_ramp.color_ramp.elements[1].color = (0.0, 0.0, 0.0, 1.0)
    links.new(norm_r.outputs["Value"], alpha_ramp.inputs["Fac"])

    # Color gradient: rich dark venous center -> deep arterial mid -> crisp inked dark meniscus rim!
    col_ramp = nodes.new("ShaderNodeValToRGB")
    col_ramp.color_ramp.interpolation = "LINEAR"
    col_ramp.color_ramp.elements[0].position = 0.15
    col_ramp.color_ramp.elements[0].color = (0.055, 0.002, 0.005, 1.0)
    col_ramp.color_ramp.elements[1].position = 0.72
    col_ramp.color_ramp.elements[1].color = (0.19, 0.006, 0.010, 1.0)
    e_rim = col_ramp.color_ramp.elements.new(0.93)
    e_rim.color = (0.025, 0.001, 0.003, 1.0)  # inked dark meniscus border!
    links.new(norm_r.outputs["Value"], col_ramp.inputs["Fac"])

    # Subtle hand-painted glossy wet sheen bands (deep crimson sheen — NEVER a glowing pink halo!)
    sheen_ramp = nodes.new("ShaderNodeValToRGB")
    sheen_ramp.color_ramp.elements[0].position = 0.66
    sheen_ramp.color_ramp.elements[0].color = (0.0, 0.0, 0.0, 1.0)
    sheen_ramp.color_ramp.elements[1].position = 0.76
    sheen_ramp.color_ramp.elements[1].color = (0.16, 0.012, 0.016, 1.0)
    links.new(noise.outputs["Fac"], sheen_ramp.inputs["Fac"])

    add_sheen = nodes.new("ShaderNodeMix")
    add_sheen.data_type = "RGBA"
    add_sheen.blend_type = "ADD"
    add_sheen.inputs["Factor"].default_value = 0.65
    links.new(col_ramp.outputs["Color"], add_sheen.inputs["A"])
    links.new(sheen_ramp.outputs["Color"], add_sheen.inputs["B"])

    # Diffuse-lit blood pool with ZERO harsh point/spot specular glare!
    pbr = nodes.new("ShaderNodeBsdfPrincipled")
    pbr.inputs["Roughness"].default_value = 0.44
    pbr.inputs["Specular IOR Level"].default_value = 0.12
    pbr.inputs["Coat Weight"].default_value = 0.14
    pbr.inputs["Coat Roughness"].default_value = 0.38
    pbr.inputs["Emission Strength"].default_value = 0.08

    links.new(add_sheen.outputs["Result"], pbr.inputs["Base Color"])
    links.new(add_sheen.outputs["Result"], pbr.inputs["Emission Color"])
    links.new(alpha_ramp.outputs["Color"], pbr.inputs["Alpha"])
    links.new(pbr.outputs["BSDF"], out.inputs["Surface"])
    return mat


def make_bone_material(name: str = "Mat_WetBone") -> bpy.types.Material:
    return make_toon_material(
        name,
        base_hex="#eadac0",
        roughness=0.35,
        cel_blend=0.95,
        rim_tint=(0.85, 0.12, 0.12),
        rim_strength=0.32,
        spec_step=0.30,
        shadow_tint=(0.28, 0.14, 0.16),
    )


def make_eye_material(name: str, iris_hex: str = "#ffffff", emissive: float = 0.25) -> bpy.types.Material:
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    nodes.clear()
    out = nodes.new("ShaderNodeOutputMaterial")
    c = hex_to_linear(iris_hex)
    # Crisp 1930s graphic eye fill (always readable, zero plastic grey washout)
    emit = nodes.new("ShaderNodeEmission")
    emit.inputs["Color"].default_value = c
    emit.inputs["Strength"].default_value = 0.88 + emissive
    links.new(emit.outputs["Emission"], out.inputs["Surface"])
    return mat


def make_emissive_material(name: str, hex_str: str, strength: float = 3.2) -> bpy.types.Material:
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


def make_stained_glass_material(name: str, tex_path: str, strength: float = 2.4) -> bpy.types.Material:
    """Glowing leaded stained-glass Tiffany lamp shade that blooms richly without clipping to solid cyan."""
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
    tex.image = load_image(tex_path)
    emit = nodes.new("ShaderNodeEmission")
    emit.inputs["Strength"].default_value = strength
    links.new(tc.outputs["UV"], tex.inputs["Vector"])
    links.new(tex.outputs["Color"], emit.inputs["Color"])
    links.new(emit.outputs["Emission"], out.inputs["Surface"])
    return mat


def make_backdrop_material(
    name: str,
    image_path: str,
    brightness: float = 0.42,
    tint_rgb: tuple[float, float, float] = (1.0, 0.96, 0.92),
) -> bpy.types.Material:
    """Painted 1930s venue cyclorama with smooth bottom horizon darkening to blend seamlessly into the 3D floor."""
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

    # Separate V coordinate to gently darken the very bottom skirt so no hard double-floor seam appears
    sep = nodes.new("ShaderNodeSeparateXYZ")
    links.new(tc.outputs["UV"], sep.inputs["Vector"])

    fade = nodes.new("ShaderNodeValToRGB")
    fade.color_ramp.elements[0].position = 0.0
    fade.color_ramp.elements[0].color = (0.14, 0.12, 0.14, 1.0)
    fade.color_ramp.elements[1].position = 0.24
    fade.color_ramp.elements[1].color = (tint_rgb[0], tint_rgb[1], tint_rgb[2], 1.0)
    links.new(sep.outputs["Y"], fade.inputs["Fac"])

    hsv = nodes.new("ShaderNodeHueSaturation")
    hsv.inputs["Saturation"].default_value = 0.92
    hsv.inputs["Value"].default_value = 0.96

    mul = nodes.new("ShaderNodeMix")
    mul.data_type = "RGBA"
    mul.blend_type = "MULTIPLY"
    mul.inputs["Factor"].default_value = 1.0

    emit = nodes.new("ShaderNodeEmission")
    emit.inputs["Strength"].default_value = brightness

    links.new(tc.outputs["UV"], tex.inputs["Vector"])
    links.new(tex.outputs["Color"], hsv.inputs["Color"])
    links.new(hsv.outputs["Color"], mul.inputs["A"])
    links.new(fade.outputs["Color"], mul.inputs["B"])
    links.new(mul.outputs["Result"], emit.inputs["Color"])
    links.new(emit.outputs["Emission"], out.inputs["Surface"])
    return mat


def make_floor_material(
    name: str,
    tex_path: str,
    repeat: float = 5.0,
    roughness: float = 0.44,
    value_scale: float = 0.48,
) -> bpy.types.Material:
    """
    Rich 1930s painted noir stage floor with smooth radial horizon vignette fade so it blends
    organically into the backdrop without hard circular edges or harsh mirror glare.
    """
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

    # Radial vignette falloff from stage center (UV 0.5, 0.5) so outer edges dissolve smoothly into noir shadow
    sub = nodes.new("ShaderNodeVectorMath")
    sub.operation = "SUBTRACT"
    sub.inputs[1].default_value = (0.5, 0.5, 0.0)
    links.new(tc.outputs["UV"], sub.inputs[0])
    rad = nodes.new("ShaderNodeVectorMath")
    rad.operation = "LENGTH"
    links.new(sub.outputs["Vector"], rad.inputs[0])

    vig = nodes.new("ShaderNodeValToRGB")
    vig.color_ramp.elements[0].position = 0.16
    vig.color_ramp.elements[0].color = (1.0, 1.0, 1.0, 1.0)
    vig.color_ramp.elements[1].position = 0.48
    vig.color_ramp.elements[1].color = (0.20, 0.17, 0.22, 1.0)
    links.new(rad.outputs["Value"], vig.inputs["Fac"])

    hsv = nodes.new("ShaderNodeHueSaturation")
    hsv.inputs["Value"].default_value = value_scale
    hsv.inputs["Saturation"].default_value = 0.85

    mul = nodes.new("ShaderNodeMix")
    mul.data_type = "RGBA"
    mul.blend_type = "MULTIPLY"
    mul.inputs["Factor"].default_value = 1.0

    pbr = nodes.new("ShaderNodeBsdfPrincipled")
    pbr.inputs["Roughness"].default_value = roughness
    pbr.inputs["Specular IOR Level"].default_value = 0.24
    pbr.inputs["Coat Weight"].default_value = 0.12
    pbr.inputs["Coat Roughness"].default_value = 0.34

    links.new(tc.outputs["UV"], mapping.inputs["Vector"])
    links.new(mapping.outputs["Vector"], tex.inputs["Vector"])
    links.new(tex.outputs["Color"], hsv.inputs["Color"])
    links.new(hsv.outputs["Color"], mul.inputs["A"])
    links.new(vig.outputs["Color"], mul.inputs["B"])
    links.new(mul.outputs["Result"], pbr.inputs["Base Color"])
    links.new(pbr.outputs["BSDF"], out.inputs["Surface"])
    return mat


def apply_ink_outline(obj: bpy.types.Object, thickness: float = 0.0095) -> None:
    if obj.type != "MESH" or thickness <= 0.0:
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
    mod.thickness_clamp = 1.6


def setup_compositor(scene: bpy.types.Scene, boss_id: str) -> None:
    """
    Blender 5.1 Compositor pass:
    - Subtle Bloom halation so Tiffany voltage, neon bars, weapon glints, muzzle flames & wet highlights sing.
    - Per-boss 1930s filmic Color Balance (lifted plum/noir shadows, warm vintage tungsten highlights).
    """
    ng = bpy.data.node_groups.new(f"Comp_{boss_id}", "CompositorNodeTree")
    scene.compositing_node_group = ng
    ng.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor")

    rl = ng.nodes.new("CompositorNodeRLayers")
    rl.location = (-400, 0)

    glare = ng.nodes.new("CompositorNodeGlare")
    glare.location = (-80, 0)
    glare.inputs["Type"].default_value = "Bloom"
    glare.inputs["Quality"].default_value = "Medium"
    glare.inputs["Threshold"].default_value = 1.35 if boss_id not in ("ivy", "bessie") else 1.15
    glare.inputs["Strength"].default_value = 0.28 if boss_id not in ("ivy", "bessie") else 0.42
    glare.inputs["Size"].default_value = 0.65

    cb = ng.nodes.new("CompositorNodeColorBalance")
    cb.location = (220, 0)
    cb.inputs["Type"].default_value = "Lift/Gamma/Gain"
    cb.inputs["Factor"].default_value = 0.65

    # Per-boss filmic Lift (lifted moody shadows), Gamma, Gain
    grades = {
        "bertie":  ((0.99, 0.96, 1.01, 1.0), (1.02, 1.00, 0.96, 1.0), (1.05, 1.01, 0.94, 1.0)),
        "charlie": ((0.96, 0.98, 1.04, 1.0), (1.00, 1.00, 1.02, 1.0), (1.04, 1.01, 0.98, 1.0)),
        "desi":    ((0.96, 0.98, 1.05, 1.0), (0.99, 1.01, 1.03, 1.0), (1.03, 1.01, 0.97, 1.0)),
        "tippi":   ((1.03, 0.98, 1.06, 1.0), (1.04, 1.00, 1.05, 1.0), (1.06, 1.01, 1.02, 1.0)),
        "bessie":  ((1.01, 0.97, 1.06, 1.0), (1.03, 0.99, 1.05, 1.0), (1.05, 1.00, 1.05, 1.0)),
        "harry":   ((1.00, 0.98, 1.02, 1.0), (1.03, 1.00, 0.96, 1.0), (1.06, 1.01, 0.94, 1.0)),
        "ivy":     ((0.96, 1.01, 1.05, 1.0), (0.98, 1.02, 1.04, 1.0), (1.02, 1.03, 1.01, 1.0)),
        "kewpie":  ((1.02, 0.96, 0.98, 1.0), (1.04, 1.00, 0.94, 1.0), (1.07, 1.01, 0.92, 1.0)),
    }
    lift, gamma, gain = grades.get(boss_id, grades["bertie"])
    for inp in cb.inputs:
        if inp.identifier == "Lift" and inp.type == "RGBA":
            inp.default_value = lift
        elif inp.identifier == "Gamma" and inp.type == "RGBA":
            inp.default_value = gamma
        elif inp.identifier == "Gain" and inp.type == "RGBA":
            inp.default_value = gain

    out = ng.nodes.new("NodeGroupOutput")
    out.location = (520, 0)

    ng.links.new(rl.outputs["Image"], glare.inputs["Image"])
    ng.links.new(glare.outputs["Image"], cb.inputs["Image"])
    ng.links.new(cb.outputs["Image"], out.inputs["Image"])
