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
    char_group: str | None = None,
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

    # Optional progressive animated directional blood-drip streaks (stretched vertically -> 1930s inked drips, NEVER cow spots!)
    if splatter_group:
        tc_sp = nodes.new("ShaderNodeTexCoord")
        tc_sp.location = (-980, 420)
        sp_map = nodes.new("ShaderNodeMapping")
        sp_map.location = (-820, 440)
        sp_map.inputs["Scale"].default_value = (2.6, 2.6, 0.36)
        links.new(tc_sp.outputs["Object"], sp_map.inputs["Vector"])

        sp_noise1 = nodes.new("ShaderNodeTexNoise")
        sp_noise1.location = (-640, 440)
        sp_noise1.inputs["Scale"].default_value = 5.4
        sp_noise1.inputs["Detail"].default_value = 2.0
        sp_noise1.inputs["Roughness"].default_value = 0.42
        links.new(sp_map.outputs["Vector"], sp_noise1.inputs["Vector"])

        sp_val = nodes.new("ShaderNodeValue")
        sp_val.name = "SplatterAmount"
        sp_val.label = splatter_group
        sp_val.outputs[0].default_value = 0.0
        sp_val.location = (-680, 290)

        is_sonny = splatter_group in ("sonny_body", "sonny_cheek")
        sp_mul = nodes.new("ShaderNodeMath")
        sp_mul.operation = "MULTIPLY"
        sp_mul.inputs[1].default_value = 0.11 if is_sonny else 0.15
        links.new(sp_val.outputs[0], sp_mul.inputs[0])

        sp_sub = nodes.new("ShaderNodeMath")
        sp_sub.operation = "SUBTRACT"
        sp_sub.inputs[0].default_value = 0.86 if is_sonny else 0.82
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
        sp_mix.inputs["B"].default_value = (0.24, 0.004, 0.007, 1.0)
        links.new(sp_mask.outputs["Value"], sp_mix.inputs["Factor"])
        links.new(base_out, sp_mix.inputs["A"])
        base_out = sp_mix.outputs["Result"]

    # Optional progressive animated electrocution charring (Ivy gown & feathers visibly darken into smoky soot!)
    if char_group:
        ch_val = nodes.new("ShaderNodeValue")
        ch_val.name = "CharAmount"
        ch_val.label = char_group
        ch_val.outputs[0].default_value = 0.0
        ch_val.location = (-680, 560)

        ch_mix = nodes.new("ShaderNodeMix")
        ch_mix.data_type = "RGBA"
        ch_mix.inputs["B"].default_value = (0.11, 0.10, 0.13, 1.0)
        links.new(ch_val.outputs[0], ch_mix.inputs["Factor"])
        links.new(base_out, ch_mix.inputs["A"])
        base_out = ch_mix.outputs["Result"]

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

    # ULTRA-CRISP 3-band 1930s film-noir graphic cel ramp (razor-hard 0.008 steps -> authentic 50/50 chiaroscuro, ZERO soft blotches!)
    ramp = nodes.new("ShaderNodeValToRGB")
    ramp.location = (180, 240)
    cr = ramp.color_ramp
    cr.interpolation = "LINEAR"
    cr.elements[0].position = 0.265
    cr.elements[0].color = (shadow_tint[0], shadow_tint[1], shadow_tint[2], 1.0)
    cr.elements[1].position = 0.276
    cr.elements[1].color = (0.76, 0.74, 0.72, 1.0)
    e2 = cr.elements.new(0.610)
    e2.color = (0.80, 0.78, 0.76, 1.0)
    e3 = cr.elements.new(0.622)
    e3.color = (1.10, 1.08, 1.04, 1.0)
    links.new(sep_hsv.outputs["Blue"], ramp.inputs["Fac"])

    # Multiply cel bands by motivated venue light chroma (75% blend -> unmistakable per-venue lighting!)
    tint_cel = nodes.new("ShaderNodeMix")
    tint_cel.data_type = "RGBA"
    tint_cel.blend_type = "MULTIPLY"
    tint_cel.inputs["Factor"].default_value = 0.75
    tint_cel.location = (400, 320)
    links.new(ramp.outputs["Color"], tint_cel.inputs["A"])
    links.new(comb_chroma.outputs["Color"], tint_cel.inputs["B"])

    # Stepped graphic Ambient Occlusion crevice ink mask (crisp 1930s cel crevices, ZERO muddy soft gradients!)
    ao = nodes.new("ShaderNodeAmbientOcclusion")
    ao.samples = 4
    ao.inputs["Distance"].default_value = 0.14
    ao.location = (-40, 60)
    ao_ramp = nodes.new("ShaderNodeValToRGB")
    ao_ramp.location = (180, 60)
    ao_ramp.color_ramp.elements[0].position = 0.26
    ao_ramp.color_ramp.elements[0].color = (0.58, 0.50, 0.60, 1.0)
    ao_ramp.color_ramp.elements[1].position = 0.34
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

    # BOLD CAMERA-RELATIVE FLEISCHER RIM CRESCENT (5-8px solid colored rim that ALWAYS pops on every camera orbit!)
    geom = nodes.new("ShaderNodeNewGeometry")
    geom.location = (-420, -180)
    cam_rim_dir = nodes.new("ShaderNodeVectorTransform")
    cam_rim_dir.vector_type = "VECTOR"
    cam_rim_dir.convert_from = "CAMERA"
    cam_rim_dir.convert_to = "WORLD"
    cam_rim_dir.inputs["Vector"].default_value = (0.62, 0.68, 0.22)
    cam_rim_dir.location = (-260, -320)

    rim_dot = nodes.new("ShaderNodeVectorMath")
    rim_dot.operation = "DOT_PRODUCT"
    rim_dot.location = (-60, -180)
    links.new(geom.outputs["Normal"], rim_dot.inputs[0])
    links.new(cam_rim_dir.outputs["Vector"], rim_dot.inputs[1])

    rim_dir_step = nodes.new("ShaderNodeMapRange")
    rim_dir_step.location = (110, -210)
    rim_dir_step.inputs["From Min"].default_value = 0.08
    rim_dir_step.inputs["From Max"].default_value = 0.16
    rim_dir_step.inputs["To Min"].default_value = 0.0
    rim_dir_step.inputs["To Max"].default_value = 1.0
    links.new(rim_dot.outputs["Value"], rim_dir_step.inputs["Value"])

    lw = nodes.new("ShaderNodeLayerWeight")
    lw.location = (-40, -60)
    lw.inputs["Blend"].default_value = 0.38
    rim_fresnel = nodes.new("ShaderNodeMapRange")
    rim_fresnel.location = (110, -60)
    # Crisp 0.025 transition band -> bold 5-8px Fleischer crescent (NEVER a pale 1px white inner line!)
    rim_fresnel.inputs["From Min"].default_value = 0.56
    rim_fresnel.inputs["From Max"].default_value = 0.59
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


def make_blood_pool_material(
    name: str = "Mat_WetBloodPool",
    seed_offset: float = 0.0,
    mode: str = "blood",
) -> bpy.types.Material:
    """
    Round 4C Pure 1930s Cuphead-Noir Organic Ink Splatter Pool (ZERO stamped oval rug!):
    - Multi-lobe asymmetric splatter union (3 offset warped lobes + radial splash fingers + satellite drops)
      so EVERY pool looks hand-inked and organic rather than a circular/oval floor rug!
    - Supports 4 boss-accurate modes:
      * "blood": rich venous/arterial crimson + bold black ink perimeter + wet streak sheen.
      * "smear": Bessie's elongated bowling-lane crimson roll smear trail!
      * "broth": Charlie's boiling spiced crab-broth spill (orange-crimson + foam rim).
      * "scorch": Ivy's blackened charred soot electrocution halo (NO red blood lake!).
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

    # Domain warp UV with two noise octaves for genuine ragged 1930s ink-splatter fingers!
    uv_off = nodes.new("ShaderNodeVectorMath")
    uv_off.operation = "ADD"
    uv_off.inputs[1].default_value = (seed_offset * 0.43, seed_offset * 0.71, 0.0)
    links.new(tc.outputs["UV"], uv_off.inputs[0])

    warp_n = nodes.new("ShaderNodeTexNoise")
    warp_n.inputs["Scale"].default_value = 4.2
    warp_n.inputs["Detail"].default_value = 3.8
    warp_n.inputs["Roughness"].default_value = 0.62
    links.new(uv_off.outputs["Vector"], warp_n.inputs["Vector"])

    warp_c = nodes.new("ShaderNodeVectorMath")
    warp_c.operation = "SUBTRACT"
    warp_c.inputs[1].default_value = (0.5, 0.5, 0.5)
    links.new(warp_n.outputs["Color"], warp_c.inputs[0])

    warp_s = nodes.new("ShaderNodeVectorMath")
    warp_s.operation = "SCALE"
    warp_s.inputs["Scale"].default_value = 0.34
    links.new(warp_c.outputs["Vector"], warp_s.inputs[0])

    def _lobe_dist(cx: float, cy: float, sx: float, sy: float):
        sub = nodes.new("ShaderNodeVectorMath")
        sub.operation = "SUBTRACT"
        sub.inputs[1].default_value = (cx, cy, 0.0)
        links.new(tc.outputs["UV"], sub.inputs[0])

        wsub = nodes.new("ShaderNodeVectorMath")
        wsub.operation = "ADD"
        links.new(sub.outputs["Vector"], wsub.inputs[0])
        links.new(warp_s.outputs["Vector"], wsub.inputs[1])

        an = nodes.new("ShaderNodeVectorMath")
        an.operation = "MULTIPLY"
        an.inputs[1].default_value = (sx, sy, 0.0)
        links.new(wsub.outputs["Vector"], an.inputs[0])

        ln = nodes.new("ShaderNodeVectorMath")
        ln.operation = "LENGTH"
        links.new(an.outputs["Vector"], ln.inputs[0])
        return ln.outputs["Value"]

    if mode == "smear":
        # Bessie: elongated diagonal bowling-lane crimson smear trail + impact puddle!
        d1 = _lobe_dist(0.50, 0.50, 1.35, 0.55)
        d2 = _lobe_dist(0.42, 0.34, 1.70, 0.72)
        d3 = _lobe_dist(0.58, 0.63, 1.45, 0.95)
    else:
        # 3 distinct asymmetric overlapping lobes -> organic hand-inked splat silhouette (ZERO oval rug!)
        d1 = _lobe_dist(0.50, 0.50, 1.15, 0.88)
        d2 = _lobe_dist(0.61, 0.43, 1.45, 1.15)
        d3 = _lobe_dist(0.40, 0.57, 1.32, 1.55)

    m12 = nodes.new("ShaderNodeMath")
    m12.operation = "MINIMUM"
    links.new(d1, m12.inputs[0])
    links.new(d2, m12.inputs[1])

    length_out = nodes.new("ShaderNodeMath")
    length_out.operation = "MINIMUM"
    links.new(m12.outputs["Value"], length_out.inputs[0])
    links.new(d3, length_out.inputs[1])

    # Fine ragged ink-edge noise
    noise = nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 5.6
    noise.inputs["Detail"].default_value = 3.5
    noise.inputs["Roughness"].default_value = 0.60
    links.new(uv_off.outputs["Vector"], noise.inputs["Vector"])

    # Discrete Voronoi satellite splatter droplets hugging the puddle perimeter
    vor = nodes.new("ShaderNodeTexVoronoi")
    vor.inputs["Scale"].default_value = 14.0
    links.new(uv_off.outputs["Vector"], vor.inputs["Vector"])

    mul_n = nodes.new("ShaderNodeMath")
    mul_n.operation = "MULTIPLY"
    mul_n.inputs[1].default_value = 0.19
    links.new(noise.outputs["Fac"], mul_n.inputs[0])

    eff_r = nodes.new("ShaderNodeMath")
    eff_r.operation = "ADD"
    links.new(length_out.outputs["Value"], eff_r.inputs[0])
    links.new(mul_n.outputs["Value"], eff_r.inputs[1])

    # Animated PoolRadius Value node (0.001 -> 0.34)
    rad_val = nodes.new("ShaderNodeValue")
    rad_val.name = "PoolRadius"
    rad_val.outputs[0].default_value = 0.001

    norm_r = nodes.new("ShaderNodeMath")
    norm_r.operation = "DIVIDE"
    links.new(eff_r.outputs["Value"], norm_r.inputs[0])
    links.new(rad_val.outputs[0], norm_r.inputs[1])

    # Satellite droplet ring: voronoi spots in band norm_r in [1.02 .. 1.38]
    sat_band_lo = nodes.new("ShaderNodeMath")
    sat_band_lo.operation = "GREATER_THAN"
    sat_band_lo.inputs[1].default_value = 1.01
    links.new(norm_r.outputs["Value"], sat_band_lo.inputs[0])

    sat_band_hi = nodes.new("ShaderNodeMath")
    sat_band_hi.operation = "LESS_THAN"
    sat_band_hi.inputs[1].default_value = 1.38
    links.new(norm_r.outputs["Value"], sat_band_hi.inputs[0])

    sat_ring = nodes.new("ShaderNodeMath")
    sat_ring.operation = "MULTIPLY"
    links.new(sat_band_lo.outputs["Value"], sat_ring.inputs[0])
    links.new(sat_band_hi.outputs["Value"], sat_ring.inputs[1])

    sat_dot = nodes.new("ShaderNodeMath")
    sat_dot.operation = "LESS_THAN"
    sat_dot.inputs[1].default_value = 0.24
    links.new(vor.outputs["Distance"], sat_dot.inputs[0])

    sat_mask = nodes.new("ShaderNodeMath")
    sat_mask.operation = "MULTIPLY"
    links.new(sat_ring.outputs["Value"], sat_mask.inputs[0])
    links.new(sat_dot.outputs["Value"], sat_mask.inputs[1])

    rad_gate = nodes.new("ShaderNodeMath")
    rad_gate.operation = "GREATER_THAN"
    rad_gate.inputs[1].default_value = 0.05
    links.new(rad_val.outputs[0], rad_gate.inputs[0])

    sat_final = nodes.new("ShaderNodeMath")
    sat_final.operation = "MULTIPLY"
    links.new(sat_mask.outputs["Value"], sat_final.inputs[0])
    links.new(rad_gate.outputs["Value"], sat_final.inputs[1])

    main_alpha = nodes.new("ShaderNodeValToRGB")
    main_alpha.color_ramp.interpolation = "LINEAR"
    if mode == "scorch":
        # Charred soot fades slightly raggedly at edges!
        main_alpha.color_ramp.elements[0].position = 0.72
        main_alpha.color_ramp.elements[0].color = (0.94, 0.94, 0.94, 1.0)
        main_alpha.color_ramp.elements[1].position = 1.00
        main_alpha.color_ramp.elements[1].color = (0.0, 0.0, 0.0, 1.0)
    else:
        main_alpha.color_ramp.elements[0].position = 0.985
        main_alpha.color_ramp.elements[0].color = (1.0, 1.0, 1.0, 1.0)
        main_alpha.color_ramp.elements[1].position = 0.996
        main_alpha.color_ramp.elements[1].color = (0.0, 0.0, 0.0, 1.0)
    links.new(norm_r.outputs["Value"], main_alpha.inputs["Fac"])

    comb_alpha = nodes.new("ShaderNodeMath")
    comb_alpha.operation = "MAXIMUM"
    links.new(main_alpha.outputs["Color"], comb_alpha.inputs[0])
    links.new(sat_final.outputs["Value"], comb_alpha.inputs[1])

    # Single-tone rich liquid body + crisp black ink meniscus (ZERO bullseye concentric center disc!)
    col_ramp = nodes.new("ShaderNodeValToRGB")
    col_ramp.color_ramp.interpolation = "CONSTANT"
    if mode == "scorch":
        col_ramp.color_ramp.elements[0].position = 0.0
        col_ramp.color_ramp.elements[0].color = (0.012, 0.010, 0.014, 1.0)   # charred jet soot core
        col_ramp.color_ramp.elements[1].position = 0.62
        col_ramp.color_ramp.elements[1].color = (0.032, 0.028, 0.036, 1.0)   # smoky ash fringe
        e_ink = col_ramp.color_ramp.elements.new(0.95)
        e_ink.color = (0.014, 0.012, 0.016, 1.0)
    elif mode == "broth":
        col_ramp.color_ramp.elements[0].position = 0.0
        col_ramp.color_ramp.elements[0].color = (0.42, 0.075, 0.018, 1.0)    # spiced crab-boil broth!
        col_ramp.color_ramp.elements[1].position = 0.84
        col_ramp.color_ramp.elements[1].color = (0.68, 0.28, 0.08, 1.0)      # simmering golden foam edge
        e_ink = col_ramp.color_ramp.elements.new(0.945)
        e_ink.color = (0.012, 0.005, 0.003, 1.0)                             # crisp black Cuphead ink outline
        e_sat = col_ramp.color_ramp.elements.new(1.005)
        e_sat.color = (0.48, 0.09, 0.02, 1.0)
    else:
        col_ramp.color_ramp.elements[0].position = 0.0
        col_ramp.color_ramp.elements[0].color = (0.125, 0.004, 0.007, 1.0)   # unified rich arterial crimson (NO bullseye!)
        col_ramp.color_ramp.elements[1].position = 0.942
        col_ramp.color_ramp.elements[1].color = (0.008, 0.002, 0.004, 1.0)   # crisp black Cuphead ink outline!
        e_sat = col_ramp.color_ramp.elements.new(1.005)
        e_sat.color = (0.120, 0.004, 0.007, 1.0)                             # satellite splatter droplets
    links.new(norm_r.outputs["Value"], col_ramp.inputs["Fac"])

    # Noise-broken glossy specular sheen patches (organic wet puddle streaks, NOT a geometric target ring!)
    if mode == "scorch":
        final_base = col_ramp.outputs["Color"]
    else:
        sheen_gt = nodes.new("ShaderNodeMath")
        sheen_gt.operation = "GREATER_THAN"
        sheen_gt.inputs[1].default_value = 0.68
        links.new(noise.outputs["Fac"], sheen_gt.inputs[0])

        sheen_in = nodes.new("ShaderNodeMath")
        sheen_in.operation = "LESS_THAN"
        sheen_in.inputs[1].default_value = 0.82
        links.new(norm_r.outputs["Value"], sheen_in.inputs[0])

        sheen_mask = nodes.new("ShaderNodeMath")
        sheen_mask.operation = "MULTIPLY"
        links.new(sheen_gt.outputs["Value"], sheen_mask.inputs[0])
        links.new(sheen_in.outputs["Value"], sheen_mask.inputs[1])

        mix_cresc = nodes.new("ShaderNodeMix")
        mix_cresc.data_type = "RGBA"
        mix_cresc.inputs["B"].default_value = (0.34, 0.020, 0.028, 1.0) if mode in ("blood", "smear") else (0.76, 0.36, 0.14, 1.0)
        links.new(sheen_mask.outputs["Value"], mix_cresc.inputs["Factor"])
        links.new(col_ramp.outputs["Color"], mix_cresc.inputs["A"])
        final_base = mix_cresc.outputs["Result"]

    # Modulate puddle by stepped diffuse lighting probe so it TAKES CAST SHADOWS & venue noir lighting!
    p_diff = nodes.new("ShaderNodeBsdfDiffuse")
    p_diff.inputs["Color"].default_value = (1.0, 1.0, 1.0, 1.0)
    p_s2r = nodes.new("ShaderNodeShaderToRGB")
    links.new(p_diff.outputs["BSDF"], p_s2r.inputs["Shader"])
    p_lr = nodes.new("ShaderNodeValToRGB")
    p_lr.color_ramp.elements[0].position = 0.14
    p_lr.color_ramp.elements[0].color = (0.48, 0.44, 0.52, 1.0)
    p_lr.color_ramp.elements[1].position = 0.36
    p_lr.color_ramp.elements[1].color = (1.0, 0.98, 0.96, 1.0)
    links.new(p_s2r.outputs["Color"], p_lr.inputs["Fac"])

    lit_pool = nodes.new("ShaderNodeMix")
    lit_pool.data_type = "RGBA"
    lit_pool.blend_type = "MULTIPLY"
    lit_pool.inputs["Factor"].default_value = 0.85
    links.new(final_base, lit_pool.inputs["A"])
    links.new(p_lr.outputs["Color"], lit_pool.inputs["B"])

    emit = nodes.new("ShaderNodeEmission")
    emit.inputs["Strength"].default_value = 0.94
    links.new(lit_pool.outputs["Result"], emit.inputs["Color"])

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

    # Smoky air noise modulation + near-camera depth fade so f2 close-ups NEVER get milky haze!
    sm_noise = nodes.new("ShaderNodeTexNoise")
    sm_noise.inputs["Scale"].default_value = 3.2
    sm_noise.inputs["Detail"].default_value = 2.0
    links.new(tc.outputs["Object"], sm_noise.inputs["Vector"])
    sm_range = nodes.new("ShaderNodeMapRange")
    sm_range.inputs["From Min"].default_value = 0.25
    sm_range.inputs["From Max"].default_value = 0.78
    sm_range.inputs["To Min"].default_value = 0.55
    sm_range.inputs["To Max"].default_value = 1.25
    links.new(sm_noise.outputs["Fac"], sm_range.inputs["Value"])

    cam_d = nodes.new("ShaderNodeCameraData")
    d_fade = nodes.new("ShaderNodeMapRange")
    d_fade.inputs["From Min"].default_value = 1.8
    d_fade.inputs["From Max"].default_value = 3.4
    d_fade.inputs["To Min"].default_value = 0.0
    d_fade.inputs["To Max"].default_value = 1.0
    links.new(cam_d.outputs["View Z Depth"], d_fade.inputs["Value"])

    m1 = nodes.new("ShaderNodeMath")
    m1.operation = "MULTIPLY"
    links.new(pow_f.outputs["Value"], m1.inputs[0])
    links.new(v_fade.outputs["Result"], m1.inputs[1])

    m_sm = nodes.new("ShaderNodeMath")
    m_sm.operation = "MULTIPLY"
    links.new(m1.outputs["Value"], m_sm.inputs[0])
    links.new(sm_range.outputs["Result"], m_sm.inputs[1])

    m_df = nodes.new("ShaderNodeMath")
    m_df.operation = "MULTIPLY"
    links.new(m_sm.outputs["Value"], m_df.inputs[0])
    links.new(d_fade.outputs["Result"], m_df.inputs[1])

    m2 = nodes.new("ShaderNodeMath")
    m2.operation = "MULTIPLY"
    m2.inputs[1].default_value = alpha
    links.new(m_df.outputs["Value"], m2.inputs[0])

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

    # Soft bell-curve vertically: thick at base seam, 100% transparent well before top edge (ZERO mid-frame horizontal seam!)
    ramp = nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.0
    ramp.color_ramp.elements[0].color = (alpha, alpha, alpha, 1.0)
    e1 = ramp.color_ramp.elements.new(0.28)
    e1.color = (alpha * 0.45, alpha * 0.45, alpha * 0.45, 1.0)
    ramp.color_ramp.elements[1].position = 0.72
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
    vig.color_ramp.elements[0].position = 0.22
    vig.color_ramp.elements[0].color = (1.0, 1.0, 1.0, 1.0)
    vig.color_ramp.elements[1].position = 0.48
    # Soft darkened gouache outer vignette blending smoothly into cyclorama mist!
    vig.color_ramp.elements[1].color = (0.36, 0.34, 0.40, 1.0)
    links.new(rad.outputs["Value"], vig.inputs["Fac"])

    hsv = nodes.new("ShaderNodeHueSaturation")
    hsv.inputs["Value"].default_value = value_scale
    hsv.inputs["Saturation"].default_value = 0.85

    mul = nodes.new("ShaderNodeMix")
    mul.data_type = "RGBA"
    mul.blend_type = "MULTIPLY"
    mul.inputs["Factor"].default_value = 1.0

    # Pure matte 1930s painted gouache stage floor (ZERO blinding white/orange/cyan specular hotspot orbs!)
    pbr = nodes.new("ShaderNodeBsdfPrincipled")
    pbr.inputs["Roughness"].default_value = 0.96
    pbr.inputs["Specular IOR Level"].default_value = 0.0
    pbr.inputs["Coat Weight"].default_value = 0.0
    pbr.inputs["Coat Roughness"].default_value = 1.0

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
    glare.inputs["Threshold"].default_value = 0.96 if boss_id not in ("ivy", "bessie") else 0.84
    glare.inputs["Strength"].default_value = 0.24 if boss_id not in ("ivy", "bessie") else 0.40
    glare.inputs["Size"].default_value = 0.50

    cb = ng.nodes.new("CompositorNodeColorBalance")
    cb.location = (0, 0)
    cb.inputs["Type"].default_value = "Lift/Gamma/Gain"
    cb.inputs["Factor"].default_value = 0.92

    # Per-venue 1930s split-tone noir grades (true deep black point <= 12 even on f2 close-ups, vivid paper whites!)
    grades = {
        "bertie":  ((0.94, 0.91, 0.95, 1.0), (1.02, 0.99, 0.93, 1.0), (1.08, 1.02, 0.92, 1.0)),
        "charlie": ((0.90, 0.94, 1.00, 1.0), (0.98, 1.00, 1.04, 1.0), (1.06, 1.02, 0.96, 1.0)),
        "desi":    ((0.90, 0.93, 1.00, 1.0), (0.97, 1.00, 1.04, 1.0), (1.06, 1.01, 0.96, 1.0)),
        "tippi":   ((0.94, 0.90, 0.99, 1.0), (1.02, 0.98, 1.03, 1.0), (1.08, 1.01, 0.96, 1.0)),
        "bessie":  ((0.94, 0.89, 1.00, 1.0), (1.02, 0.97, 1.05, 1.0), (1.08, 0.98, 1.06, 1.0)),
        "harry":   ((0.94, 0.92, 0.95, 1.0), (1.03, 0.99, 0.92, 1.0), (1.08, 1.02, 0.90, 1.0)),
        "ivy":     ((0.90, 0.95, 0.99, 1.0), (0.96, 1.02, 1.04, 1.0), (1.04, 1.05, 1.00, 1.0)),
        "kewpie":  ((0.96, 0.91, 0.92, 1.0), (1.04, 0.99, 0.91, 1.0), (1.09, 1.01, 0.89, 1.0)),
    }
    lift, gamma, gain = grades.get(boss_id, grades["bertie"])
    for inp in cb.inputs:
        if inp.identifier == "Lift" and inp.type == "RGBA":
            inp.default_value = lift
        elif inp.identifier == "Gamma" and inp.type == "RGBA":
            inp.default_value = gamma
        elif inp.identifier == "Gain" and inp.type == "RGBA":
            inp.default_value = gain

    # Subtle radial cinema oval vignette
    mask = ng.nodes.new("CompositorNodeEllipseMask")
    mask.location = (-80, -280)
    mask.inputs["Size"].default_value = (0.94, 0.92)

    blur = ng.nodes.new("CompositorNodeBlur")
    blur.location = (120, -280)
    blur.inputs["Size"].default_value = (240.0, 240.0)

    vig_mix = ng.nodes.new("ShaderNodeMix")
    vig_mix.data_type = "RGBA"
    vig_mix.blend_type = "MULTIPLY"
    vig_mix.inputs["Factor"].default_value = 0.26
    vig_mix.location = (280, 0)

    # AUTHENTIC 1930s ANIMATED CELLULOID FILM GRAIN (on-2s vintage stock grain -> keyframed in build_fatality.py!)
    grain = ng.nodes.new("ShaderNodeTexNoise")
    grain.name = "FilmGrainNoise"
    grain.location = (260, -260)
    grain.noise_dimensions = "4D"
    grain.inputs["Scale"].default_value = 420.0
    grain.inputs["Detail"].default_value = 1.6
    grain.inputs["Roughness"].default_value = 0.58
    grain.inputs["W"].default_value = 0.0

    grain_mix = ng.nodes.new("ShaderNodeMix")
    grain_mix.data_type = "RGBA"
    grain_mix.blend_type = "SOFT_LIGHT"
    grain_mix.inputs["Factor"].default_value = 0.145
    grain_mix.location = (440, 0)

    # CRISP 1-FRAME WHITE/CREAM GRAPHIC IMPACT FLASH (WCAG-safe: max 2 beats per 1s window!)
    flash_mix = ng.nodes.new("ShaderNodeMix")
    flash_mix.name = "ImpactFlashMix"
    flash_mix.data_type = "RGBA"
    flash_mix.blend_type = "MIX"
    flash_mix.inputs["Factor"].default_value = 0.0
    flash_mix.inputs["B"].default_value = (1.0, 0.99, 0.94, 1.0)
    flash_mix.location = (580, 0)

    # CLASSIC 1930s FLEISCHER / CUPHEAD CIRCULAR IRIS-OUT ON FINAL 10 FRAMES (fr=186..195, ZERO side-matte bars!)
    iris = ng.nodes.new("CompositorNodeEllipseMask")
    iris.name = "IrisOutMask"
    iris.location = (560, -280)
    iris.inputs["Size"].default_value = (1.02, 1.02)
    iris.inputs["Position"].default_value = (0.50, 0.50)

    iris_mix = ng.nodes.new("ShaderNodeMix")
    iris_mix.name = "IrisOutMix"
    iris_mix.data_type = "RGBA"
    iris_mix.blend_type = "MULTIPLY"
    iris_mix.inputs["Factor"].default_value = 0.0
    iris_mix.location = (740, 0)

    ng.links.new(rl.outputs["Image"], glare.inputs["Image"])
    ng.links.new(glare.outputs["Image"], cb.inputs["Image"])
    ng.links.new(mask.outputs["Mask"], blur.inputs["Image"])
    ng.links.new(cb.outputs["Image"], vig_mix.inputs["A"])
    ng.links.new(blur.outputs["Image"], vig_mix.inputs["B"])
    ng.links.new(vig_mix.outputs["Result"], grain_mix.inputs["A"])
    ng.links.new(grain.outputs["Factor"], grain_mix.inputs["B"])
    ng.links.new(grain_mix.outputs["Result"], flash_mix.inputs["A"])
    ng.links.new(flash_mix.outputs["Result"], iris_mix.inputs["A"])
    ng.links.new(iris.outputs["Mask"], iris_mix.inputs["B"])

    out = ng.nodes.new("NodeGroupOutput")
    out.location = (940, 0)
    ng.links.new(iris_mix.outputs["Result"], out.inputs["Image"])
