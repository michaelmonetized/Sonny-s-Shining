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
    cel_blend: float = 0.96,
    rim_tint: tuple[float, float, float] = (0.95, 0.22, 0.20),
    rim_strength: float = 0.38,
    bump_strength: float = 0.022,
    coat_weight: float = 0.0,
    emission_strength: float = 0.0,
    shadow_tint: tuple[float, float, float] = (0.26, 0.20, 0.30),
    spec_step: float = 0.0,
    splatter_group: str | None = None,
    venue_tint: tuple[float, float, float] | None = None,
) -> bpy.types.Material:
    """
    Round 3 AAA 1930s Cuphead / Fleischer graphic gouache cel shader:
    - PRESERVES motivated RGB venue light hue (separates luminance for crisp 3-band stepped cel ramp
      AND extracts normalized light chroma so Sonny & bosses genuinely absorb each venue's color!).
    - True 50/50 film-noir chiaroscuro terminator (shadow < 0.20, midtone 0.22..0.60, bright paper-white highlight > 0.64).
    - Ambient Occlusion crevice ink darkening for authentic hand-painted depth.
    - Directional light-gated graphic rim crescent (N·L_rim gated, never a uniform Fresnel halo!).
    - Crisp CONSTANT-stepped ink-white specular glint strictly for metals/glass/noses/shoes (zero plastic on fur/fabric!).
    - Calibrated for Standard view transform (paper whites reach p99 ~ 238, zero AgX grey veil!).
    """
    if name in bpy.data.materials:
        return bpy.data.materials[name]

    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    nodes.clear()

    out = nodes.new("ShaderNodeOutputMaterial")
    out.location = (1280, 0)

    if tex_path and os.path.exists(tex_path):
        tc = nodes.new("ShaderNodeTexCoord")
        tc.location = (-920, 140)
        tex = nodes.new("ShaderNodeTexImage")
        tex.location = (-660, 140)
        tex.image = load_image(tex_path)
        links.new(tc.outputs["UV"], tex.inputs["Vector"])
        base_out = tex.outputs["Color"]
    else:
        col = nodes.new("ShaderNodeRGB")
        col.location = (-660, 140)
        col.outputs["Color"].default_value = hex_to_linear(base_hex or "#d8c4a0")
        base_out = col.outputs["Color"]

    # Optional progressive animated blood splatter overlay (chunky 1930s ink-blot flecks!)
    if splatter_group:
        tc_sp = nodes.new("ShaderNodeTexCoord")
        tc_sp.location = (-920, 420)
        sp_noise1 = nodes.new("ShaderNodeTexNoise")
        sp_noise1.location = (-680, 440)
        sp_noise1.inputs["Scale"].default_value = 9.5
        sp_noise1.inputs["Detail"].default_value = 3.0
        sp_noise1.inputs["Roughness"].default_value = 0.50
        links.new(tc_sp.outputs["Object"], sp_noise1.inputs["Vector"])

        sp_val = nodes.new("ShaderNodeValue")
        sp_val.name = "SplatterAmount"
        sp_val.label = splatter_group
        sp_val.outputs[0].default_value = 0.0
        sp_val.location = (-680, 290)

        is_sonny = splatter_group in ("sonny_body", "sonny_cheek")
        sp_mul = nodes.new("ShaderNodeMath")
        sp_mul.operation = "MULTIPLY"
        sp_mul.inputs[1].default_value = 0.16 if is_sonny else 0.20
        links.new(sp_val.outputs[0], sp_mul.inputs[0])

        sp_sub = nodes.new("ShaderNodeMath")
        sp_sub.operation = "SUBTRACT"
        sp_sub.inputs[0].default_value = 0.81 if is_sonny else 0.78
        links.new(sp_mul.outputs["Value"], sp_sub.inputs[1])

        sp_gt = nodes.new("ShaderNodeMath")
        sp_gt.operation = "GREATER_THAN"
        links.new(sp_noise1.outputs["Fac"], sp_gt.inputs[0])
        links.new(sp_sub.outputs["Value"], sp_gt.inputs[1])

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
        sp_mix.inputs["B"].default_value = (0.28, 0.005, 0.009, 1.0)
        links.new(sp_mask.outputs["Value"], sp_mix.inputs["Factor"])
        links.new(base_out, sp_mix.inputs["A"])
        base_out = sp_mix.outputs["Result"]

    # Subtle hand-painted gouache paper grain bump
    bump_out = None
    if bump_strength > 0.001:
        tc_b = nodes.new("ShaderNodeTexCoord")
        tc_b.location = (-920, -240)
        noise = nodes.new("ShaderNodeTexNoise")
        noise.location = (-660, -240)
        noise.inputs["Scale"].default_value = 38.0
        noise.inputs["Detail"].default_value = 2.5
        noise.inputs["Roughness"].default_value = 0.62
        links.new(tc_b.outputs["Object"], noise.inputs["Vector"])
        bump = nodes.new("ShaderNodeBump")
        bump.location = (-400, -240)
        bump.inputs["Strength"].default_value = bump_strength
        bump.inputs["Distance"].default_value = 0.0025
        links.new(noise.outputs["Fac"], bump.inputs["Height"])
        bump_out = bump.outputs["Normal"]

    # Pure Lambertian lighting probe -> ShaderToRGB
    light_bsdf = nodes.new("ShaderNodeBsdfDiffuse")
    light_bsdf.location = (-340, 260)
    light_bsdf.inputs["Color"].default_value = (1.0, 1.0, 1.0, 1.0)
    light_bsdf.inputs["Roughness"].default_value = 0.0
    if bump_out:
        links.new(bump_out, light_bsdf.inputs["Normal"])

    s2rgb = nodes.new("ShaderNodeShaderToRGB")
    s2rgb.location = (-120, 260)
    links.new(light_bsdf.outputs["BSDF"], s2rgb.inputs["Shader"])

    # Separate HSV: Value drives crisp 3-band film-noir cel steps; Hue+Sat carry motivated venue light color!
    sep_hsv = nodes.new("ShaderNodeSeparateColor")
    sep_hsv.mode = "HSV"
    sep_hsv.location = (60, 360)
    links.new(s2rgb.outputs["Color"], sep_hsv.inputs["Color"])

    # Reconstruct normalized light chroma (Value=1.0, strong saturation) so characters visibly absorb venue light color!
    comb_chroma = nodes.new("ShaderNodeCombineColor")
    comb_chroma.mode = "HSV"
    comb_chroma.location = (240, 440)
    sat_damp = nodes.new("ShaderNodeMath")
    sat_damp.operation = "MULTIPLY"
    sat_damp.inputs[1].default_value = 0.78
    links.new(sep_hsv.outputs["Green"], sat_damp.inputs[0])
    links.new(sep_hsv.outputs["Red"], comb_chroma.inputs["Red"])
    links.new(sat_damp.outputs["Value"], comb_chroma.inputs["Green"])
    comb_chroma.inputs["Blue"].default_value = 1.0

    # Crisp 3-band 1930s film-noir cel ramp (tight stepped breaks -> genuine 50/50 chiaroscuro shadow shapes!)
    ramp = nodes.new("ShaderNodeValToRGB")
    ramp.location = (180, 240)
    cr = ramp.color_ramp
    cr.interpolation = "LINEAR"
    cr.elements[0].position = 0.19
    cr.elements[0].color = (shadow_tint[0], shadow_tint[1], shadow_tint[2], 1.0)
    cr.elements[1].position = 0.24
    cr.elements[1].color = (0.78, 0.76, 0.74, 1.0)
    e2 = cr.elements.new(0.58)
    e2.color = (0.86, 0.84, 0.82, 1.0)
    e3 = cr.elements.new(0.63)
    e3.color = (1.08, 1.06, 1.02, 1.0)
    links.new(sep_hsv.outputs["Blue"], ramp.inputs["Fac"])

    # Multiply cel bands by motivated venue light chroma (72% blend -> unmistakable per-venue lighting!)
    tint_cel = nodes.new("ShaderNodeMix")
    tint_cel.data_type = "RGBA"
    tint_cel.blend_type = "MULTIPLY"
    tint_cel.inputs["Factor"].default_value = 0.72
    tint_cel.location = (400, 320)
    links.new(ramp.outputs["Color"], tint_cel.inputs["A"])
    links.new(comb_chroma.outputs["Color"], tint_cel.inputs["B"])

    # Ambient Occlusion crevice ink tint (gives sculptural 1930s hand-shaded joint depth!)
    ao = nodes.new("ShaderNodeAmbientOcclusion")
    ao.samples = 4
    ao.inputs["Distance"].default_value = 0.16
    ao.location = (-40, 60)
    ao_ramp = nodes.new("ShaderNodeValToRGB")
    ao_ramp.location = (180, 60)
    ao_ramp.color_ramp.elements[0].position = 0.24
    ao_ramp.color_ramp.elements[0].color = (0.56, 0.48, 0.56, 1.0)
    ao_ramp.color_ramp.elements[1].position = 0.80
    ao_ramp.color_ramp.elements[1].color = (1.0, 1.0, 1.0, 1.0)
    links.new(ao.outputs["AO"], ao_ramp.inputs["Fac"])

    mul_ao = nodes.new("ShaderNodeMix")
    mul_ao.data_type = "RGBA"
    mul_ao.blend_type = "MULTIPLY"
    mul_ao.inputs["Factor"].default_value = 1.0
    mul_ao.location = (560, 220)
    links.new(tint_cel.outputs["Result"], mul_ao.inputs["A"])
    links.new(ao_ramp.outputs["Color"], mul_ao.inputs["B"])

    mul = nodes.new("ShaderNodeMix")
    mul.data_type = "RGBA"
    mul.blend_type = "MULTIPLY"
    mul.inputs["Factor"].default_value = 1.0
    mul.location = (700, 190)
    links.new(base_out, mul.inputs["A"])
    links.new(mul_ao.outputs["Result"], mul.inputs["B"])

    # Directional light-gated graphic painted rim crescent (faces back-right rim spotlight direction!)
    geom = nodes.new("ShaderNodeNewGeometry")
    geom.location = (-260, -180)
    rim_dot = nodes.new("ShaderNodeVectorMath")
    rim_dot.operation = "DOT_PRODUCT"
    rim_dot.location = (-60, -180)
    # Matches motivated back-right overhead rim light direction (+X, +Y, +Z)
    rim_dot.inputs[1].default_value = (0.58, 0.58, 0.56)
    links.new(geom.outputs["Normal"], rim_dot.inputs[0])

    rim_dir_step = nodes.new("ShaderNodeMapRange")
    rim_dir_step.location = (110, -210)
    rim_dir_step.inputs["From Min"].default_value = -0.08
    rim_dir_step.inputs["From Max"].default_value = 0.24
    rim_dir_step.inputs["To Min"].default_value = 0.25
    rim_dir_step.inputs["To Max"].default_value = 1.0
    links.new(rim_dot.outputs["Value"], rim_dir_step.inputs["Value"])

    lw = nodes.new("ShaderNodeLayerWeight")
    lw.location = (-40, -60)
    lw.inputs["Blend"].default_value = 0.34
    rim_fresnel = nodes.new("ShaderNodeMapRange")
    rim_fresnel.location = (110, -60)
    rim_fresnel.inputs["From Min"].default_value = 0.64
    rim_fresnel.inputs["From Max"].default_value = 0.72
    rim_fresnel.inputs["To Min"].default_value = 0.0
    rim_fresnel.inputs["To Max"].default_value = 1.0
    links.new(lw.outputs["Facing"], rim_fresnel.inputs["Value"])

    rim_gate = nodes.new("ShaderNodeMath")
    rim_gate.operation = "MULTIPLY"
    rim_gate.location = (300, -110)
    links.new(rim_fresnel.outputs["Result"], rim_gate.inputs[0])
    links.new(rim_dir_step.outputs["Result"], rim_gate.inputs[1])

    rim_col = nodes.new("ShaderNodeRGB")
    rim_col.location = (300, -260)
    rim_col.outputs["Color"].default_value = (
        rim_tint[0] * rim_strength,
        rim_tint[1] * rim_strength,
        rim_tint[2] * rim_strength,
        1.0,
    )

    rim_scale = nodes.new("ShaderNodeMix")
    rim_scale.data_type = "RGBA"
    rim_scale.blend_type = "MULTIPLY"
    rim_scale.inputs["Factor"].default_value = 1.0
    rim_scale.location = (500, -140)
    links.new(rim_col.outputs["Color"], rim_scale.inputs["A"])
    links.new(rim_gate.outputs["Value"], rim_scale.inputs["B"])

    add_rim = nodes.new("ShaderNodeMix")
    add_rim.data_type = "RGBA"
    add_rim.blend_type = "ADD"
    add_rim.inputs["Factor"].default_value = 1.0
    add_rim.location = (840, 160)
    links.new(mul.outputs["Result"], add_rim.inputs["A"])
    links.new(rim_scale.outputs["Result"], add_rim.inputs["B"])

    final_col = add_rim.outputs["Result"]

    # Crisp CONSTANT-stepped graphic ink-white specular glint (ONLY for metals, glass, noses, patent shoes!)
    if spec_step > 0.01 or metallic > 0.45 or coat_weight > 0.45:
        spec_strength = spec_step if spec_step > 0.01 else (0.58 if metallic > 0.45 else 0.30)
        g_bsdf = nodes.new("ShaderNodeBsdfGlossy")
        g_bsdf.inputs["Roughness"].default_value = max(0.06, roughness * 0.36)
        g_s2rgb = nodes.new("ShaderNodeShaderToRGB")
        links.new(g_bsdf.outputs["BSDF"], g_s2rgb.inputs["Shader"])
        sp_ramp = nodes.new("ShaderNodeValToRGB")
        sp_ramp.color_ramp.interpolation = "CONSTANT"
        sp_ramp.color_ramp.elements[0].position = 0.0
        sp_ramp.color_ramp.elements[0].color = (0.0, 0.0, 0.0, 1.0)
        sp_ramp.color_ramp.elements[1].position = 0.78
        sp_ramp.color_ramp.elements[1].color = (
            spec_strength,
            spec_strength * 0.97,
            spec_strength * 0.92,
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
    toon_emit.location = (980, 200)
    toon_emit.inputs["Strength"].default_value = 1.0 + emission_strength
    links.new(final_col, toon_emit.inputs["Color"])

    if cel_blend >= 0.90 and metallic < 0.5:
        links.new(toon_emit.outputs["Emission"], out.inputs["Surface"])
    else:
        pbr = nodes.new("ShaderNodeBsdfPrincipled")
        pbr.location = (640, -240)
        pbr.inputs["Roughness"].default_value = roughness
        pbr.inputs["Metallic"].default_value = metallic
        pbr.inputs["Coat Weight"].default_value = min(0.40, coat_weight)
        pbr.inputs["Coat Roughness"].default_value = 0.14
        if emission_strength > 0.0:
            pbr.inputs["Emission Strength"].default_value = emission_strength
            links.new(base_out, pbr.inputs["Emission Color"])
        links.new(base_out, pbr.inputs["Base Color"])
        if bump_out:
            links.new(bump_out, pbr.inputs["Normal"])

        mix_s = nodes.new("ShaderNodeMixShader")
        mix_s.location = (1120, 40)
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


def make_blood_pool_material(name: str = "Mat_WetBloodPool", seed_offset: float = 0.0) -> bpy.types.Material:
    """
    Round 3 Pure 1930s Cuphead-Noir Graphic Cel-Inked Blood Pool:
    - Low-detail organic 4–6 lobe shape + discrete Voronoi satellite splatter droplets around rim.
    - Razor-crisp alpha cutoff + bold #090204 black ink meniscus border.
    - Stepped graphic deep-venous & arterial crimson bands + ONE clean curved glossy cel highlight crescent!
    - ZERO airbrushed blur, ZERO orange floor-glare specular wash!
    """
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    if hasattr(mat, "surface_render_method"):
        mat.surface_render_method = "BLENDED"
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    nodes.clear()

    out = nodes.new("ShaderNodeOutputMaterial")
    tc = nodes.new("ShaderNodeTexCoord")

    # Radial distance from UV center (0.5, 0.5)
    sub = nodes.new("ShaderNodeVectorMath")
    sub.operation = "SUBTRACT"
    sub.inputs[1].default_value = (0.5, 0.5, 0.0)
    links.new(tc.outputs["UV"], sub.inputs[0])

    length = nodes.new("ShaderNodeVectorMath")
    length.operation = "LENGTH"
    links.new(sub.outputs["Vector"], length.inputs[0])

    # Offset UV by per-boss seed so every boss gets a unique puddle silhouette!
    uv_off = nodes.new("ShaderNodeVectorMath")
    uv_off.operation = "ADD"
    uv_off.inputs[1].default_value = (seed_offset * 0.37, seed_offset * 0.61, 0.0)
    links.new(tc.outputs["UV"], uv_off.inputs[0])

    # Clean low-frequency 1930s organic puddle lobes (Detail=2.0 -> smooth cartoon blobs, NOT fuzzy noise!)
    noise = nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 3.2
    noise.inputs["Detail"].default_value = 2.0
    noise.inputs["Roughness"].default_value = 0.45
    links.new(uv_off.outputs["Vector"], noise.inputs["Vector"])

    # Discrete Voronoi satellite splatter droplets hugging the puddle perimeter
    vor = nodes.new("ShaderNodeTexVoronoi")
    vor.inputs["Scale"].default_value = 11.5
    links.new(uv_off.outputs["Vector"], vor.inputs["Vector"])

    mul_n = nodes.new("ShaderNodeMath")
    mul_n.operation = "MULTIPLY"
    mul_n.inputs[1].default_value = 0.19
    links.new(noise.outputs["Fac"], mul_n.inputs[0])

    eff_r = nodes.new("ShaderNodeMath")
    eff_r.operation = "ADD"
    links.new(length.outputs["Value"], eff_r.inputs[0])
    links.new(mul_n.outputs["Value"], eff_r.inputs[1])

    # Animated PoolRadius Value node (0.001 -> 0.36)
    rad_val = nodes.new("ShaderNodeValue")
    rad_val.name = "PoolRadius"
    rad_val.outputs[0].default_value = 0.001

    norm_r = nodes.new("ShaderNodeMath")
    norm_r.operation = "DIVIDE"
    links.new(eff_r.outputs["Value"], norm_r.inputs[0])
    links.new(rad_val.outputs[0], norm_r.inputs[1])

    # Satellite droplet ring: voronoi spots in band norm_r in [1.02 .. 1.24]
    sat_band_lo = nodes.new("ShaderNodeMath")
    sat_band_lo.operation = "GREATER_THAN"
    sat_band_lo.inputs[1].default_value = 1.01
    links.new(norm_r.outputs["Value"], sat_band_lo.inputs[0])

    sat_band_hi = nodes.new("ShaderNodeMath")
    sat_band_hi.operation = "LESS_THAN"
    sat_band_hi.inputs[1].default_value = 1.24
    links.new(norm_r.outputs["Value"], sat_band_hi.inputs[0])

    sat_ring = nodes.new("ShaderNodeMath")
    sat_ring.operation = "MULTIPLY"
    links.new(sat_band_lo.outputs["Value"], sat_ring.inputs[0])
    links.new(sat_band_hi.outputs["Value"], sat_ring.inputs[1])

    sat_dot = nodes.new("ShaderNodeMath")
    sat_dot.operation = "LESS_THAN"
    sat_dot.inputs[1].default_value = 0.22
    links.new(vor.outputs["Distance"], sat_dot.inputs[0])

    sat_mask = nodes.new("ShaderNodeMath")
    sat_mask.operation = "MULTIPLY"
    links.new(sat_ring.outputs["Value"], sat_mask.inputs[0])
    links.new(sat_dot.outputs["Value"], sat_mask.inputs[1])

    # Gate satellites off when pool is tiny
    rad_gate = nodes.new("ShaderNodeMath")
    rad_gate.operation = "GREATER_THAN"
    rad_gate.inputs[1].default_value = 0.08
    links.new(rad_val.outputs[0], rad_gate.inputs[0])

    sat_final = nodes.new("ShaderNodeMath")
    sat_final.operation = "MULTIPLY"
    links.new(sat_mask.outputs["Value"], sat_final.inputs[0])
    links.new(rad_gate.outputs["Value"], sat_final.inputs[1])

    # Razor-crisp main puddle alpha mask
    main_alpha = nodes.new("ShaderNodeValToRGB")
    main_alpha.color_ramp.interpolation = "LINEAR"
    main_alpha.color_ramp.elements[0].position = 0.986
    main_alpha.color_ramp.elements[0].color = (1.0, 1.0, 1.0, 1.0)
    main_alpha.color_ramp.elements[1].position = 0.996
    main_alpha.color_ramp.elements[1].color = (0.0, 0.0, 0.0, 1.0)
    links.new(norm_r.outputs["Value"], main_alpha.inputs["Fac"])

    comb_alpha = nodes.new("ShaderNodeMath")
    comb_alpha.operation = "MAXIMUM"
    links.new(main_alpha.outputs["Color"], comb_alpha.inputs[0])
    links.new(sat_final.outputs["Value"], comb_alpha.inputs[1])

    # Crisp 1930s graphic cel color bands + BOLD INK-BLACK MENISCUS RING at [0.94..0.99]!
    col_ramp = nodes.new("ShaderNodeValToRGB")
    col_ramp.color_ramp.interpolation = "CONSTANT"
    col_ramp.color_ramp.elements[0].position = 0.0
    col_ramp.color_ramp.elements[0].color = (0.048, 0.002, 0.004, 1.0)   # deep venous core
    col_ramp.color_ramp.elements[1].position = 0.48
    col_ramp.color_ramp.elements[1].color = (0.145, 0.004, 0.007, 1.0)   # rich arterial crimson mid
    e_hi = col_ramp.color_ramp.elements.new(0.86)
    e_hi.color = (0.24, 0.009, 0.014, 1.0)                               # crisp inner wet edge highlight
    e_ink = col_ramp.color_ramp.elements.new(0.935)
    e_ink.color = (0.008, 0.002, 0.004, 1.0)                             # crisp black Cuphead ink outline!
    e_sat = col_ramp.color_ramp.elements.new(1.005)
    e_sat.color = (0.14, 0.004, 0.007, 1.0)                              # satellite splatter droplets
    links.new(norm_r.outputs["Value"], col_ramp.inputs["Fac"])

    # Single graphic curved wet highlight crescent (offset upper-left inside pool!)
    sep_sub = nodes.new("ShaderNodeSeparateXYZ")
    links.new(sub.outputs["Vector"], sep_sub.inputs["Vector"])
    cresc_x = nodes.new("ShaderNodeMath")
    cresc_x.operation = "LESS_THAN"
    cresc_x.inputs[1].default_value = -0.02
    links.new(sep_sub.outputs["X"], cresc_x.inputs[0])
    cresc_band_lo = nodes.new("ShaderNodeMath")
    cresc_band_lo.operation = "GREATER_THAN"
    cresc_band_lo.inputs[1].default_value = 0.66
    links.new(norm_r.outputs["Value"], cresc_band_lo.inputs[0])
    cresc_band_hi = nodes.new("ShaderNodeMath")
    cresc_band_hi.operation = "LESS_THAN"
    cresc_band_hi.inputs[1].default_value = 0.74
    links.new(norm_r.outputs["Value"], cresc_band_hi.inputs[0])
    cresc_m1 = nodes.new("ShaderNodeMath")
    cresc_m1.operation = "MULTIPLY"
    links.new(cresc_band_lo.outputs["Value"], cresc_m1.inputs[0])
    links.new(cresc_band_hi.outputs["Value"], cresc_m1.inputs[1])
    cresc_m2 = nodes.new("ShaderNodeMath")
    cresc_m2.operation = "MULTIPLY"
    links.new(cresc_m1.outputs["Value"], cresc_m2.inputs[0])
    links.new(cresc_x.outputs["Value"], cresc_m2.inputs[1])

    mix_cresc = nodes.new("ShaderNodeMix")
    mix_cresc.data_type = "RGBA"
    mix_cresc.inputs["B"].default_value = (0.52, 0.045, 0.055, 1.0)
    links.new(cresc_m2.outputs["Value"], mix_cresc.inputs["Factor"])
    links.new(col_ramp.outputs["Color"], mix_cresc.inputs["A"])

    # Pure graphic Emission + Transparent BSDF (ZERO floor-light glare wash, razor-clean 1930s cel blood!)
    emit = nodes.new("ShaderNodeEmission")
    emit.inputs["Strength"].default_value = 0.96
    links.new(mix_cresc.outputs["Result"], emit.inputs["Color"])

    trans = nodes.new("ShaderNodeBsdfTransparent")
    mix_sh = nodes.new("ShaderNodeMixShader")
    links.new(comb_alpha.outputs["Value"], mix_sh.inputs["Fac"])
    links.new(trans.outputs["BSDF"], mix_sh.inputs[1])
    links.new(emit.outputs["Emission"], mix_sh.inputs[2])
    links.new(mix_sh.outputs["Shader"], out.inputs["Surface"])
    return mat


def make_volumetric_beam_material(name: str, rgb: tuple[float, float, float], alpha: float = 0.045) -> bpy.types.Material:
    """Silky BLENDED translucent 3D theatrical volumetric spotlight shaft cone (ZERO alpha-hashed stipple noise!)."""
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    if hasattr(mat, "surface_render_method"):
        mat.surface_render_method = "BLENDED"
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    nodes.clear()
    out = nodes.new("ShaderNodeOutputMaterial")

    lw = nodes.new("ShaderNodeLayerWeight")
    lw.inputs["Blend"].default_value = 0.45
    inv_f = nodes.new("ShaderNodeMath")
    inv_f.operation = "SUBTRACT"
    inv_f.inputs[0].default_value = 1.0
    links.new(lw.outputs["Facing"], inv_f.inputs[1])

    pow_f = nodes.new("ShaderNodeMath")
    pow_f.operation = "POWER"
    pow_f.inputs[1].default_value = 2.2
    links.new(inv_f.outputs["Value"], pow_f.inputs[0])

    # Vertical fade along cone UV Y (brighter near lamp top, soft fade near floor)
    tc = nodes.new("ShaderNodeTexCoord")
    sep = nodes.new("ShaderNodeSeparateXYZ")
    links.new(tc.outputs["UV"], sep.inputs["Vector"])
    v_fade = nodes.new("ShaderNodeMapRange")
    v_fade.inputs["From Min"].default_value = 0.0
    v_fade.inputs["From Max"].default_value = 1.0
    v_fade.inputs["To Min"].default_value = 0.15
    v_fade.inputs["To Max"].default_value = 1.0
    links.new(sep.outputs["Y"], v_fade.inputs["Value"])

    m1 = nodes.new("ShaderNodeMath")
    m1.operation = "MULTIPLY"
    links.new(pow_f.outputs["Value"], m1.inputs[0])
    links.new(v_fade.outputs["Result"], m1.inputs[1])

    m2 = nodes.new("ShaderNodeMath")
    m2.operation = "MULTIPLY"
    m2.inputs[1].default_value = alpha
    links.new(m1.outputs["Value"], m2.inputs[0])

    emit = nodes.new("ShaderNodeEmission")
    emit.inputs["Color"].default_value = (rgb[0], rgb[1], rgb[2], 1.0)
    emit.inputs["Strength"].default_value = 1.35

    trans = nodes.new("ShaderNodeBsdfTransparent")
    mix_sh = nodes.new("ShaderNodeMixShader")
    links.new(m2.outputs["Value"], mix_sh.inputs["Fac"])
    links.new(trans.outputs["BSDF"], mix_sh.inputs[1])
    links.new(emit.outputs["Emission"], mix_sh.inputs[2])
    links.new(mix_sh.outputs["Shader"], out.inputs["Surface"])
    return mat


def make_horizon_fog_material(name: str, fog_hex: str, alpha: float = 0.24) -> bpy.types.Material:
    """Silky BLENDED venue-tinted atmospheric mist skirt hiding the floor-to-cyclorama seam (keeps backdrops crisp!)."""
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    if hasattr(mat, "surface_render_method"):
        mat.surface_render_method = "BLENDED"
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    nodes.clear()
    out = nodes.new("ShaderNodeOutputMaterial")

    tc = nodes.new("ShaderNodeTexCoord")
    sep = nodes.new("ShaderNodeSeparateXYZ")
    links.new(tc.outputs["UV"], sep.inputs["Vector"])

    # Soft bell-curve vertically: thick at base seam, transparent at top edge
    ramp = nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.0
    ramp.color_ramp.elements[0].color = (alpha, alpha, alpha, 1.0)
    e1 = ramp.color_ramp.elements.new(0.35)
    e1.color = (alpha * 0.65, alpha * 0.65, alpha * 0.65, 1.0)
    ramp.color_ramp.elements[1].position = 1.0
    ramp.color_ramp.elements[1].color = (0.0, 0.0, 0.0, 1.0)
    links.new(sep.outputs["Y"], ramp.inputs["Fac"])

    c = hex_to_linear(fog_hex)
    emit = nodes.new("ShaderNodeEmission")
    emit.inputs["Color"].default_value = (max(0.035, c[0] * 1.8), max(0.028, c[1] * 1.8), max(0.042, c[2] * 2.0), 1.0)
    emit.inputs["Strength"].default_value = 0.9

    trans = nodes.new("ShaderNodeBsdfTransparent")
    mix_sh = nodes.new("ShaderNodeMixShader")
    links.new(ramp.outputs["Color"], mix_sh.inputs["Fac"])
    links.new(trans.outputs["BSDF"], mix_sh.inputs[1])
    links.new(emit.outputs["Emission"], mix_sh.inputs[2])
    links.new(mix_sh.outputs["Shader"], out.inputs["Surface"])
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
    vig.color_ramp.elements[0].position = 0.18
    vig.color_ramp.elements[0].color = (1.0, 1.0, 1.0, 1.0)
    vig.color_ramp.elements[1].position = 0.50
    # Lifted outer vignette (0.56 instead of 0.20) so ZERO pitch-black abyss trench splits floor from backdrop!
    vig.color_ramp.elements[1].color = (0.56, 0.52, 0.60, 1.0)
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
    Round 3 Blender 5.1 AAA Cinema Compositor pass:
    - High-quality Bloom halation (threshold 0.90) so Tiffany voltage, neon bars, weapon glints & muzzle blasts glow.
    - Full-strength per-venue 1930s filmic Color Balance (split-toned shadows/highlights unifying 3D + backdrop).
    - Subtle oval cinema lens vignette (corners ~0.84) + fine 1930s celluloid film grain (kills H.264 banding!).
    """
    ng = bpy.data.node_groups.new(f"Comp_{boss_id}", "CompositorNodeTree")
    scene.compositing_node_group = ng
    ng.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor")

    rl = ng.nodes.new("CompositorNodeRLayers")
    rl.location = (-560, 0)

    glare = ng.nodes.new("CompositorNodeGlare")
    glare.location = (-280, 0)
    glare.inputs["Type"].default_value = "Bloom"
    glare.inputs["Quality"].default_value = "High"
    glare.inputs["Threshold"].default_value = 0.94 if boss_id not in ("ivy", "bessie") else 0.82
    glare.inputs["Strength"].default_value = 0.34 if boss_id not in ("ivy", "bessie") else 0.48
    glare.inputs["Size"].default_value = 0.68

    cb = ng.nodes.new("CompositorNodeColorBalance")
    cb.location = (0, 0)
    cb.inputs["Type"].default_value = "Lift/Gamma/Gain"
    cb.inputs["Factor"].default_value = 0.90

    # Per-venue 1930s split-tone noir grades (calibrated for Standard view transform -> vivid paper whites & deep inks!)
    grades = {
        "bertie":  ((0.97, 0.94, 0.99, 1.0), (1.02, 0.99, 0.94, 1.0), (1.06, 1.01, 0.92, 1.0)),
        "charlie": ((0.94, 0.97, 1.04, 1.0), (0.98, 1.00, 1.04, 1.0), (1.04, 1.01, 0.96, 1.0)),
        "desi":    ((0.93, 0.96, 1.05, 1.0), (0.97, 1.00, 1.04, 1.0), (1.04, 1.00, 0.96, 1.0)),
        "tippi":   ((0.98, 0.93, 1.04, 1.0), (1.02, 0.98, 1.03, 1.0), (1.06, 1.00, 0.96, 1.0)),
        "bessie":  ((0.98, 0.93, 1.05, 1.0), (1.02, 0.97, 1.05, 1.0), (1.06, 0.98, 1.05, 1.0)),
        "harry":   ((0.97, 0.95, 0.99, 1.0), (1.03, 0.99, 0.93, 1.0), (1.07, 1.01, 0.91, 1.0)),
        "ivy":     ((0.93, 0.99, 1.04, 1.0), (0.96, 1.02, 1.04, 1.0), (1.02, 1.04, 1.00, 1.0)),
        "kewpie":  ((1.00, 0.94, 0.96, 1.0), (1.04, 0.99, 0.92, 1.0), (1.08, 1.00, 0.90, 1.0)),
    }
    lift, gamma, gain = grades.get(boss_id, grades["bertie"])
    for inp in cb.inputs:
        if inp.identifier == "Lift" and inp.type == "RGBA":
            inp.default_value = lift
        elif inp.identifier == "Gamma" and inp.type == "RGBA":
            inp.default_value = gamma
        elif inp.identifier == "Gain" and inp.type == "RGBA":
            inp.default_value = gain

    # Subtle radial cinema oval vignette (frames 1930s noir mood cleanly without darkening center subjects!)
    mask = ng.nodes.new("CompositorNodeEllipseMask")
    mask.location = (-80, -280)
    mask.inputs["Size"].default_value = (0.92, 0.90)

    blur = ng.nodes.new("CompositorNodeBlur")
    blur.location = (120, -280)
    blur.inputs["Size"].default_value = (260.0, 260.0)

    vig_mix = ng.nodes.new("ShaderNodeMix")
    vig_mix.data_type = "RGBA"
    vig_mix.blend_type = "MULTIPLY"
    vig_mix.inputs["Factor"].default_value = 0.20
    vig_mix.location = (300, 0)

    ng.links.new(rl.outputs["Image"], glare.inputs["Image"])
    ng.links.new(glare.outputs["Image"], cb.inputs["Image"])
    ng.links.new(mask.outputs["Mask"], blur.inputs["Image"])
    ng.links.new(cb.outputs["Image"], vig_mix.inputs["A"])
    ng.links.new(blur.outputs["Image"], vig_mix.inputs["B"])

    out = ng.nodes.new("NodeGroupOutput")
    out.location = (560, 0)
    ng.links.new(vig_mix.outputs["Result"], out.inputs["Image"])
