import bpy
import bmesh
import math
import os
from mathutils import Vector, Euler

OUT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "trzy-domy-3d", "models", "furniture", "custom"))
os.makedirs(OUT_DIR, exist_ok=True)


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def srgb_to_linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hex_rgba(h, a=1.0):
    h = h.lstrip("#")
    r, g, b = (int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4))
    return (srgb_to_linear(r), srgb_to_linear(g), srgb_to_linear(b), a)


def make_mat(name, color_hex, roughness=0.5, metallic=0.0, emission_hex=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = hex_rgba(color_hex)
        bsdf.inputs["Roughness"].default_value = roughness
        bsdf.inputs["Metallic"].default_value = metallic
        if emission_hex:
            if "Emission Color" in bsdf.inputs:
                bsdf.inputs["Emission Color"].default_value = hex_rgba(emission_hex)
            elif "Emission" in bsdf.inputs:
                bsdf.inputs["Emission"].default_value = hex_rgba(emission_hex)
            if "Emission Strength" in bsdf.inputs:
                bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def shade_smooth(obj):
    if obj.type != "MESH":
        return
    for poly in obj.data.polygons:
        poly.use_smooth = True


def add_bevel(obj, width=0.008, segments=2):
    mod = obj.modifiers.new(name="Bevel", type="BEVEL")
    mod.width = width
    mod.segments = segments
    mod.limit_method = "ANGLE"
    mod.angle_limit = math.radians(30)


def assign_mat(obj, mat):
    if len(obj.data.materials) == 0:
        obj.data.materials.append(mat)
    else:
        obj.data.materials[0] = mat


def add_box(name, size, center, mat, bevel=0.0, segments=2, rot_deg=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=center)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = size
    obj.rotation_euler = tuple(math.radians(a) for a in rot_deg)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    if bevel > 0:
        add_bevel(obj, width=bevel, segments=segments)
        bpy.ops.object.convert(target="MESH")
    assign_mat(obj, mat)
    shade_smooth(obj)
    return obj


def add_cyl(name, radius, depth, center, mat, verts=28, rot_deg=(0, 0, 0), bevel=0.0):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth, location=center)
    obj = bpy.context.active_object
    obj.name = name
    obj.rotation_euler = tuple(math.radians(a) for a in rot_deg)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    if bevel > 0:
        add_bevel(obj, width=bevel, segments=2)
        bpy.ops.object.convert(target="MESH")
    assign_mat(obj, mat)
    shade_smooth(obj)
    return obj


def export_glb(filename):
    path = os.path.join(OUT_DIR, filename)
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        export_yup=True,
        export_materials="EXPORT",
        export_normals=True,
    )
    kb = os.path.getsize(path) / 1024.0
    print(f"Exported {filename}: {kb:.1f} KB")
    assert kb < 300.0, f"{filename} exceeded 300 KB ({kb:.1f} KB)"


# ---------------------------------------------------------------------------
# 1. Oak plinth coffee table (1.10 x 1.10 x 0.34 m)
# ---------------------------------------------------------------------------
def build_oak_plinth_coffee_table():
    reset_scene()
    oak = make_mat("WarmOak", "#c8a071", roughness=0.55)
    oak_dark = make_mat("WarmOakRecess", "#ac8253", roughness=0.64)
    # Recessed plinth base
    add_box("plinth", (0.74, 0.74, 0.20), (0, 0, 0.10), oak_dark, bevel=0.008, segments=2)
    # Shadow reveal collar
    add_box("collar", (0.70, 0.70, 0.02), (0, 0, 0.205), oak_dark, bevel=0.003, segments=1)
    # Thick chunky beveled top slab
    add_box("top_slab", (1.10, 1.10, 0.13), (0, 0, 0.275), oak, bevel=0.014, segments=3)
    export_glb("oak_plinth_coffee_table.glb")


# ---------------------------------------------------------------------------
# 2. Floating oak media console (2.15 x 0.44 x 0.36 m, front -Y)
# ---------------------------------------------------------------------------
def build_floating_oak_media_console():
    reset_scene()
    oak = make_mat("WarmOak", "#c9a273", roughness=0.54)
    oak_gap = make_mat("WarmOakGap", "#9e7548", roughness=0.68)
    led = make_mat("WarmLED", "#fff1cf", roughness=0.25, emission_hex="#ffd68a", emission_strength=2.5)
    # Main carcass
    add_box("carcass", (2.15, 0.42, 0.345), (0, 0.01, 0.1875), oak, bevel=0.006, segments=2)
    # Recessed dark shadow reveal behind drawers
    add_box("shadow_reveal", (2.12, 0.016, 0.31), (0, -0.198, 0.1875), oak_gap)
    # 4 handleless drawer fronts on front (-Y)
    w = (2.14 - 5 * 0.008) / 4.0
    for i in range(4):
        x = -1.07 + 0.008 + w / 2.0 + i * (w + 0.008)
        add_box(f"drawer_{i}", (w, 0.022, 0.315), (x, -0.209, 0.1875), oak, bevel=0.004, segments=2)
    # Thin bottom LED diffuser strip
    add_box("led_strip", (2.02, 0.05, 0.012), (0, -0.10, 0.006), led)
    export_glb("floating_oak_media_console.glb")


# ---------------------------------------------------------------------------
# 3. Knitted pouf (0.60 x 0.60 x 0.35 m)
# ---------------------------------------------------------------------------
def build_knitted_pouf():
    reset_scene()
    knit = make_mat("KnitBeige", "#dfd3bf", roughness=0.93)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=48, v_segments=22, radius=1.0)
    for v in bm.verts:
        p = v.co
        r_xy = math.hypot(p.x, p.y)
        theta = math.atan2(p.y, p.x)
        # latitude parameter [0..1] from equator
        lat = math.acos(max(-1.0, min(1.0, p.z)))
        sin_lat = math.sin(lat)
        # Cable-knit braid wave displacement
        rib = 1.0 + 0.036 * math.sin(16.0 * theta + 1.8 * math.sin(4.0 * lat)) * (sin_lat ** 1.3)
        x = p.x * 0.30 * rib
        y = p.y * 0.30 * rib
        z = (p.z + 1.0) * 0.178
        # Flatten base nicely on floor and subtle tuft dimple at top
        if z < 0.025:
            z *= 0.25
        if r_xy < 0.25 and p.z > 0.7:
            z -= 0.016 * (1.0 - r_xy / 0.25)
        v.co = Vector((x, y, z))
    mesh = bpy.data.meshes.new("KnittedPoufMesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new("KnittedPouf", mesh)
    bpy.context.collection.objects.link(obj)
    assign_mat(obj, knit)
    shade_smooth(obj)
    export_glb("knitted_pouf.glb")


# ---------------------------------------------------------------------------
# 4. Oak stump side table + brushed brass mushroom lamp (0.38 x 0.38 x 0.76 m)
# ---------------------------------------------------------------------------
def build_stump_side_table():
    reset_scene()
    oak_bark = make_mat("OakBark", "#b48858", roughness=0.72)
    oak_top = make_mat("OakCutTop", "#cfa878", roughness=0.52)
    brass = make_mat("BrushedBrass", "#caa459", roughness=0.25, metallic=0.88)
    led = make_mat("WarmGlow", "#fff2d0", roughness=0.2, emission_hex="#ffd280", emission_strength=3.0)

    # Organic slightly fluted oak stump body (h=0.45 m)
    bm = bmesh.new()
    segs = 32
    rings = 10
    h = 0.455
    verts_grid = []
    for r_i in range(rings + 1):
        t = r_i / rings
        z = t * h
        taper = 1.0 - 0.04 * math.sin(t * math.pi)
        ring = []
        for s_i in range(segs):
            ang = 2.0 * math.pi * s_i / segs
            flute = 1.0 + 0.032 * math.sin(5 * ang + 0.4 * t) + 0.018 * math.cos(11 * ang)
            rad = 0.182 * taper * flute
            ring.append(bm.verts.new((rad * math.cos(ang), rad * math.sin(ang), z)))
        verts_grid.append(ring)
    for r_i in range(rings):
        for s_i in range(segs):
            n_i = (s_i + 1) % segs
            bm.faces.new((verts_grid[r_i][s_i], verts_grid[r_i][n_i], verts_grid[r_i + 1][n_i], verts_grid[r_i + 1][s_i]))
    bm.faces.new(list(reversed(verts_grid[0])))
    top_face = bm.faces.new(verts_grid[-1])
    mesh = bpy.data.meshes.new("StumpMesh")
    bm.to_mesh(mesh)
    bm.free()
    stump = bpy.data.objects.new("OakStump", mesh)
    bpy.context.collection.objects.link(stump)
    stump.data.materials.append(oak_bark)
    stump.data.materials.append(oak_top)
    stump.data.polygons[-1].material_index = 1
    shade_smooth(stump)

    # Cut wood disc cap cleanly on top
    add_cyl("stump_cap", 0.175, 0.012, (0, 0, 0.456), oak_top, verts=32, bevel=0.003)

    # Brushed brass mushroom lamp sitting on top of stump (offset slightly)
    lx, ly = 0.02, -0.02
    add_cyl("lamp_base", 0.068, 0.014, (lx, ly, 0.469), brass, verts=28, bevel=0.003)
    add_cyl("lamp_stem", 0.016, 0.165, (lx, ly, 0.558), brass, verts=20)
    # Hemispherical mushroom dome
    bpy.ops.mesh.primitive_uv_sphere_add(segments=28, ring_count=14, radius=0.125, location=(lx, ly, 0.635))
    dome = bpy.context.active_object
    dome.name = "mushroom_dome"
    bm = bmesh.new()
    bm.from_mesh(dome.data)
    for v in list(bm.verts):
        if v.co.z < -0.005:
            v.co.z = 0.0
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.002)
    bm.to_mesh(dome.data)
    bm.free()
    dome.scale = (1.0, 1.0, 0.92)
    bpy.ops.object.transform_apply(scale=True)
    assign_mat(dome, brass)
    shade_smooth(dome)
    add_cyl("lamp_diffuser", 0.108, 0.008, (lx, ly, 0.633), led, verts=24)

    export_glb("stump_side_table.glb")


# ---------------------------------------------------------------------------
# 5. Coffee table stacked art books (0.32 x 0.24 x 0.09 m)
# ---------------------------------------------------------------------------
def build_coffee_table_books():
    reset_scene()
    linen_a = make_mat("LinenBookSand", "#e3dacb", roughness=0.88)
    linen_b = make_mat("LinenBookCream", "#f0eae0", roughness=0.86)
    linen_c = make_mat("LinenBookDustyBlue", "#8ca3b1", roughness=0.84)
    pages = make_mat("BookPages", "#f7f3eb", roughness=0.92)

    specs = [
        ("book_bottom", (0.32, 0.24, 0.032), (0.0, 0.0, 0.016), 0.0, linen_a),
        ("book_mid", (0.29, 0.22, 0.028), (0.005, -0.006, 0.046), 7.0, linen_b),
        ("book_top", (0.25, 0.19, 0.024), (-0.004, 0.004, 0.072), -5.0, linen_c),
    ]
    for name, (bw, bd, bh), (cx, cy, cz), rz, cover_mat in specs:
        add_box(name + "_cover_bot", (bw, bd, 0.004), (cx, cy, cz - bh / 2 + 0.002), cover_mat, rot_deg=(0, 0, rz))
        add_box(name + "_cover_top", (bw, bd, 0.004), (cx, cy, cz + bh / 2 - 0.002), cover_mat, rot_deg=(0, 0, rz))
        add_box(name + "_spine", (0.006, bd, bh), (cx - (bw / 2 - 0.003) * math.cos(math.radians(rz)), cy - (bw / 2 - 0.003) * math.sin(math.radians(rz)), cz), cover_mat, rot_deg=(0, 0, rz))
        add_box(name + "_pages", (bw - 0.014, bd - 0.012, bh - 0.008), (cx + 0.002, cy, cz), pages, rot_deg=(0, 0, rz))

    export_glb("coffee_table_books.glb")


# ---------------------------------------------------------------------------
# 6. Oak X-pedestal dining table (1.75 x 0.90 x 0.76 m, long axis along X)
# ---------------------------------------------------------------------------
def build_oak_x_dining_table():
    reset_scene()
    oak = make_mat("WarmOakTable", "#c69c6d", roughness=0.52)
    oak_base = make_mat("WarmOakPedestal", "#ba8f60", roughness=0.58)
    # Chunky beveled rectangular oak top (1.75 x 0.90 x 0.056 m)
    add_box("table_top", (1.75, 0.90, 0.056), (0, 0, 0.732), oak, bevel=0.010, segments=2)
    # Recessed longitudinal apron beam under tabletop
    add_box("apron", (1.18, 0.18, 0.045), (0, 0, 0.682), oak_base, bevel=0.004, segments=1)
    # Dramatic crossed-X oak pedestal slabs (matching reference image 1)
    # Slab lengths ~1.12 m, thickness 0.11 m, depth 0.56 m, tilted +-34 deg in X-Z plane
    add_box("leg_x_a", (0.11, 0.56, 0.85), (0, 0, 0.352), oak_base, bevel=0.006, segments=2, rot_deg=(0, 35, 0))
    add_box("leg_x_b", (0.11, 0.56, 0.85), (0, 0, 0.352), oak_base, bevel=0.006, segments=2, rot_deg=(0, -35, 0))
    # Subtle floor tie beam cleanly at base center for crisp X intersection
    add_box("floor_pad", (0.62, 0.54, 0.018), (0, 0, 0.009), oak_base, bevel=0.003, segments=1)
    # Trim any protruding bottom below z=0 by lifting slightly? Wait: 0.352 - 0.425*cos(35) = 0.0038 > 0!
    # Check top: 0.352 + 0.425*cos(35) = 0.700 (meets bottom of apron/top cleanly at z=0.704!)
    export_glb("oak_x_dining_table.glb")


# ---------------------------------------------------------------------------
# 7. Curved cream boucle dining chair with matte-black frame (0.56 x 0.56 x 0.78 m, front -Y)
# ---------------------------------------------------------------------------
def build_boucle_dining_chair():
    reset_scene()
    boucle = make_mat("CreamBoucle", "#efe8dc", roughness=0.92)
    steel = make_mat("MatteBlackSteel", "#1e2022", roughness=0.38, metallic=0.80)

    # 1. Plump rounded seat cushion at z=0.41..0.49
    bpy.ops.mesh.primitive_cylinder_add(vertices=28, radius=0.235, depth=0.085, location=(0, -0.015, 0.448))
    seat = bpy.context.active_object
    seat.name = "seat_cushion"
    seat.scale = (1.02, 0.96, 1.0)
    bpy.ops.object.transform_apply(scale=True)
    add_bevel(seat, width=0.024, segments=3)
    bpy.ops.object.convert(target="MESH")
    assign_mat(seat, boucle)
    shade_smooth(seat)

    # 2. Curved crescent barrel-backrest cushion wrapping around +Y & sides (z=0.57..0.76)
    bm = bmesh.new()
    u_steps = 22
    v_steps = 8
    arc_deg = 165.0  # -82.5 to +82.5 around +Y
    r_mid = 0.225
    half_t = 0.036
    z0, z1 = 0.565, 0.765
    outer_ring = []
    inner_ring = []
    for iu in range(u_steps + 1):
        t = iu / u_steps
        ang = math.radians(-arc_deg / 2.0 + t * arc_deg)
        nx, ny = math.sin(ang), math.cos(ang)  # +Y is backrest rear center (ang=0)
        # Taper cushion slightly thicker/rounded at ends
        edge_round = math.sin(t * math.pi) ** 0.35
        t_cur = half_t * (0.65 + 0.35 * edge_round)
        col_o, col_i = [], []
        for iv in range(v_steps + 1):
            tv = iv / v_steps
            z = z0 + tv * (z1 - z0)
            bulge = math.sin(tv * math.pi) ** 0.4
            ro = r_mid + t_cur * bulge
            ri = r_mid - t_cur * bulge
            col_o.append(bm.verts.new((nx * ro, ny * ro + 0.015, z)))
            col_i.append(bm.verts.new((nx * ri, ny * ri + 0.015, z)))
        outer_ring.append(col_o)
        inner_ring.append(col_i)
    for iu in range(u_steps):
        for iv in range(v_steps):
            bm.faces.new((outer_ring[iu][iv], outer_ring[iu + 1][iv], outer_ring[iu + 1][iv + 1], outer_ring[iu][iv + 1]))
            bm.faces.new((inner_ring[iu][iv], inner_ring[iu][iv + 1], inner_ring[iu + 1][iv + 1], inner_ring[iu + 1][iv]))
    for iu in range(u_steps):
        bm.faces.new((outer_ring[iu][0], inner_ring[iu][0], inner_ring[iu + 1][0], outer_ring[iu + 1][0]))
        bm.faces.new((outer_ring[iu][-1], outer_ring[iu + 1][-1], inner_ring[iu + 1][-1], inner_ring[iu][-1]))
    for iv in range(v_steps):
        bm.faces.new((outer_ring[0][iv], outer_ring[0][iv + 1], inner_ring[0][iv + 1], inner_ring[0][iv]))
        bm.faces.new((outer_ring[-1][iv], inner_ring[-1][iv], inner_ring[-1][iv + 1], outer_ring[-1][iv + 1]))

    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.001)
    mesh = bpy.data.meshes.new("BackrestMesh")
    bm.to_mesh(mesh)
    bm.free()
    back = bpy.data.objects.new("backrest_cushion", mesh)
    bpy.context.collection.objects.link(back)
    assign_mat(back, boucle)
    shade_smooth(back)

    # 3. Matte-black tubular metal frame (4 splayed legs + wrap-around backrest rail + 2 rear uprights)
    def add_tube(name, pts, rad=0.010):
        curve = bpy.data.curves.new(name + "_curve", type="CURVE")
        curve.dimensions = "3D"
        curve.bevel_depth = rad
        curve.bevel_resolution = 3
        spline = curve.splines.new("POLY")
        spline.points.add(len(pts) - 1)
        for idx, (px, py, pz) in enumerate(pts):
            spline.points[idx].co = (px, py, pz, 1.0)
        cobj = bpy.data.objects.new(name, curve)
        bpy.context.collection.objects.link(cobj)
        bpy.context.view_layer.objects.active = cobj
        cobj.select_set(True)
        bpy.ops.object.convert(target="MESH")
        cobj = bpy.context.active_object
        assign_mat(cobj, steel)
        shade_smooth(cobj)
        cobj.select_set(False)
        return cobj

    # 4 splayed legs meeting under seat frame
    legs = [
        ("leg_fl", [(-0.22, -0.20, 0.0), (-0.17, -0.15, 0.41)]),
        ("leg_fr", [(0.22, -0.20, 0.0), (0.17, -0.15, 0.41)]),
        ("leg_rl", [(-0.22, 0.21, 0.0), (-0.17, 0.16, 0.41)]),
        ("leg_rr", [(0.22, 0.21, 0.0), (0.17, 0.16, 0.41)]),
        ("underframe_x", [(-0.17, 0.0, 0.405), (0.17, 0.0, 0.405)]),
        ("underframe_y", [(0.0, -0.15, 0.405), (0.0, 0.16, 0.405)]),
    ]
    for lname, lpts in legs:
        add_tube(lname, lpts, rad=0.0105)

    # Wrap-around black exterior backrest rail hugging outside of bouclé cushion (ref image 1)
    rail_pts = []
    r_rail = 0.268
    for iu in range(25):
        ang = math.radians(-85.0 + iu * (170.0 / 24.0))
        rail_pts.append((math.sin(ang) * r_rail, math.cos(ang) * r_rail + 0.015, 0.625))
    add_tube("backrest_wrap_rail", rail_pts, rad=0.0085)

    # Two slim rear uprights connecting rear legs through seat to backrest rail
    for sx in (-1, 1):
        ang = math.radians(sx * 32.0)
        add_tube(f"rear_upright_{sx}", [
            (sx * 0.17, 0.16, 0.405),
            (math.sin(ang) * r_rail, math.cos(ang) * r_rail + 0.015, 0.625),
        ], rad=0.009)

    export_glb("boucle_dining_chair.glb")


# ---------------------------------------------------------------------------
# 8. Sculptural wave pendant lamp (1.22 x 0.52 x 0.90 m, long axis along X)
# ---------------------------------------------------------------------------
def build_wave_pendant_lamp():
    reset_scene()
    oak = make_mat("WarmOakVeneer", "#d0a573", roughness=0.46)
    led = make_mat("WarmLampGlow", "#fff0cb", roughness=0.25, emission_hex="#ffd282", emission_strength=2.8)
    steel = make_mat("MatteBlackCanopy", "#1d1f21", roughness=0.35, metallic=0.80)

    # Sculptural double-curved organic wave shade (ref image 1) at z=0.0..0.22 m
    nx, ny = 36, 14
    L, W = 1.22, 0.52
    bm = bmesh.new()
    grid = []
    for ix in range(nx + 1):
        u = (ix / nx) * 2.0 - 1.0  # -1..1 along X
        x = u * (L / 2.0)
        row = []
        for iy in range(ny + 1):
            v = (iy / ny) * 2.0 - 1.0  # -1..1 along Y
            # Taper width organically at ends for flowing petal silhouette
            width_scale = 0.58 + 0.42 * math.cos(u * math.pi * 0.45)
            y = v * (W / 2.0) * width_scale
            # Double sinusoidal saddle/wave curve matching reference image 1
            z = 0.11 + 0.078 * math.sin(u * math.pi * 1.1) - 0.048 * math.cos(u * math.pi * 2.0) * (1.0 - 0.45 * v * v) + 0.025 * (v * v)
            row.append(bm.verts.new((x, y, z)))
        grid.append(row)
    for ix in range(nx):
        for iy in range(ny):
            bm.faces.new((grid[ix][iy], grid[ix + 1][iy], grid[ix + 1][iy + 1], grid[ix][iy + 1]))

    mesh = bpy.data.meshes.new("WaveShadeMesh")
    bm.to_mesh(mesh)
    bm.free()
    shade = bpy.data.objects.new("WaveShade", mesh)
    bpy.context.collection.objects.link(shade)
    shade.data.materials.append(oak)
    shade.data.materials.append(led)
    # Give shade real thickness with Solidify; inner/bottom gets warm glow material (material_offset=1)
    sol = shade.modifiers.new(name="Solidify", type="SOLIDIFY")
    sol.thickness = 0.016
    sol.offset = 0.0
    sol.material_offset = 1
    bpy.context.view_layer.objects.active = shade
    shade.select_set(True)
    bpy.ops.object.convert(target="MESH")
    shade_smooth(shade)
    shade.select_set(False)

    # Two slim matte-black suspension rods from wave crest (~0.14..0.18) up to matte-black canopy at z=0.89
    for rx in (-0.22, 0.22):
        add_cyl(f"rod_{rx}", 0.0045, 0.74, (rx, 0, 0.52), steel, verts=12)
    add_cyl("ceiling_canopy", 0.085, 0.032, (0, 0, 0.884), steel, verts=24, bevel=0.004)

    export_glb("wave_pendant_lamp.glb")


# ---------------------------------------------------------------------------
# Helpers for organic cushions, pillows, knitted throws, and tubular curves
# ---------------------------------------------------------------------------
def add_pillow_cushion(name, size, center, mat, crown=0.022, rot_deg=(0, 0, 0), subdiv=1):
    w, d, h = size
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 0))
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = (w, d, h)
    bpy.ops.object.transform_apply(scale=True)
    # Bevel + simple subdivide so cushion crowns smoothly
    bevel = obj.modifiers.new(name="Bevel", type="BEVEL")
    bevel.width = min(w, d, h) * 0.22
    bevel.segments = 2
    if subdiv > 0:
        sub = obj.modifiers.new(name="Subsurf", type="SUBSURF")
        sub.levels = subdiv
        sub.render_levels = subdiv
    bpy.ops.object.convert(target="MESH")

    bm = bmesh.new()
    bm.from_mesh(obj.data)
    hw, hd = max(w / 2.0, 1e-4), max(d / 2.0, 1e-4)
    for v in bm.verts:
        nx = min(1.0, abs(v.co.x) / hw)
        ny = min(1.0, abs(v.co.y) / hd)
        dome = math.cos(nx * math.pi * 0.5) * math.cos(ny * math.pi * 0.5)
        if v.co.z > 0:
            v.co.z += crown * dome
        else:
            v.co.z -= crown * 0.25 * dome
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(obj.data)
    bm.free()

    obj.rotation_euler = tuple(math.radians(a) for a in rot_deg)
    obj.location = center
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    assign_mat(obj, mat)
    shade_smooth(obj)
    return obj


def add_throw_pillow(name, size, center, rot_deg, mat):
    w, t, h = size
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 0))
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = (w, t, h)
    bpy.ops.object.transform_apply(scale=True)
    sub = obj.modifiers.new(name="Subsurf", type="SUBSURF")
    sub.levels = 2
    sub.render_levels = 2
    bpy.ops.object.convert(target="MESH")

    bm = bmesh.new()
    bm.from_mesh(obj.data)
    hw, hh = max(w / 2.0, 1e-4), max(h / 2.0, 1e-4)
    for v in bm.verts:
        ux = v.co.x / hw
        uz = v.co.z / hh
        r2 = min(1.0, ux * ux + uz * uz)
        # Puff middle, gently pinch seams & pull corners slightly outward
        puff = 1.0 + 0.55 * (1.0 - r2)
        pinch = 1.0 - 0.14 * math.sin(abs(ux) * math.pi) * (1.0 - abs(uz))
        v.co.y *= puff
        v.co.x *= pinch if abs(uz) < 0.85 else 1.05
        v.co.z *= pinch if abs(ux) < 0.85 else 1.04
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(obj.data)
    bm.free()

    obj.rotation_euler = tuple(math.radians(a) for a in rot_deg)
    obj.location = center
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    assign_mat(obj, mat)
    shade_smooth(obj)
    return obj


def add_tube_curve(name, pts, rad, mat, res=4):
    curve = bpy.data.curves.new(name + "_curve", type="CURVE")
    curve.dimensions = "3D"
    curve.bevel_depth = rad
    curve.bevel_resolution = res
    spline = curve.splines.new("POLY")
    spline.points.add(len(pts) - 1)
    for idx, (px, py, pz) in enumerate(pts):
        spline.points[idx].co = (px, py, pz, 1.0)
    cobj = bpy.data.objects.new(name, curve)
    bpy.context.collection.objects.link(cobj)
    bpy.context.view_layer.objects.active = cobj
    cobj.select_set(True)
    bpy.ops.object.convert(target="MESH")
    cobj = bpy.context.active_object
    assign_mat(cobj, mat)
    shade_smooth(cobj)
    cobj.select_set(False)
    return cobj


def add_draped_blanket(name, x_range, y_range, z_top, x_front, z_drop, mat, rib_freq=28.0):
    nx, nu = 22, 18
    y0, y1 = y_range
    x_back = x_range[1]
    bm = bmesh.new()
    grid = []
    # Path s goes from x_back -> x_front along top, curves over edge, then drops down to z_drop
    for ix in range(nx + 1):
        s = ix / nx  # 0 (top back) -> 0.58 (front top lip) -> 1.0 (hanging hem)
        row = []
        for iy in range(nu + 1):
            v = iy / nu
            y = y0 + v * (y1 - y0)
            wave = 0.010 * math.sin(v * math.pi * 3.5 + s * 2.0) + 0.004 * math.cos(v * rib_freq)
            if s <= 0.56:
                t = s / 0.56
                x = x_back + t * (x_front - x_back)
                z = z_top + abs(wave) * 0.8 + 0.008 * math.sin(t * math.pi)
            elif s <= 0.68:
                t = (s - 0.56) / 0.12
                ang = t * math.pi * 0.5
                r_edge = 0.035
                x = x_front - r_edge * math.sin(ang) + wave * 0.3
                z = (z_top - r_edge) + r_edge * math.cos(ang)
            else:
                t = (s - 0.68) / 0.32
                x = x_front - 0.032 + 0.014 * math.sin(t * math.pi + v * 3.0) + wave * 0.7
                z = (z_top - 0.035) - t * (z_top - 0.035 - z_drop)
            row.append(bm.verts.new((x, y, z)))
        grid.append(row)
    for ix in range(nx):
        for iy in range(nu):
            bm.faces.new((grid[ix][iy], grid[ix + 1][iy], grid[ix + 1][iy + 1], grid[ix][iy + 1]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name + "Mesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    sol = obj.modifiers.new(name="Solidify", type="SOLIDIFY")
    sol.thickness = 0.016
    sol.offset = 0.0
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.convert(target="MESH")
    shade_smooth(obj)
    obj.select_set(False)
    return obj


# ---------------------------------------------------------------------------
# 9. Modular L-shaped cream-linen sectional sofa + chaise (1.80 x 3.10 x 0.84 m, yaw=0)
# ---------------------------------------------------------------------------
def build_modular_linen_sectional():
    reset_scene()
    linen = make_mat("CreamLinen", "#eee6d8", roughness=0.91)
    linen_base = make_mat("CreamLinenPlinth", "#e4dac9", roughness=0.93)
    blue_pillow = make_mat("DustyBluePillow", "#6e899e", roughness=0.89)
    sand_pillow = make_mat("SandPillow", "#d8ccb9", roughness=0.92)
    knit_throw = make_mat("KnitThrow", "#e7dfd0", roughness=0.95)
    foot_mat = make_mat("DarkWoodFoot", "#2b241e", roughness=0.65)

    # Recessed low dark feet (z = 0..0.04)
    for fx, fy in [
        (0.02, -1.46), (0.82, -1.46), (0.02, -0.45), (0.82, -0.45),
        (0.02, 0.50), (0.82, 0.50), (-0.82, 0.63), (-0.82, 1.47), (0.82, 1.47),
    ]:
        add_cyl(f"foot_{fx}_{fy}", 0.026, 0.04, (fx, fy, 0.02), foot_mat, verts=12)

    # Lower modular plinth frame (long main section + garden-end chaise L)
    add_box("base_main", (0.98, 3.10, 0.20), (0.41, 0.0, 0.14), linen_base, bevel=0.015, segments=2)
    add_box("base_chaise", (0.84, 0.98, 0.20), (-0.48, 1.06, 0.14), linen_base, bevel=0.015, segments=2)

    # Architectural track backrest wall (+X) and wide low armrests
    add_box("backrest_wall", (0.24, 3.10, 0.70), (0.78, 0.0, 0.39), linen, bevel=0.020, segments=2)
    add_box("arm_fireplace", (0.98, 0.24, 0.56), (0.41, -1.43, 0.32), linen, bevel=0.020, segments=2)
    add_box("arm_chaise_outer", (0.82, 0.22, 0.56), (0.49, 1.44, 0.32), linen, bevel=0.020, segments=2)

    # 3 plump main seat cushions (x = -0.10..0.67, z = 0.24..0.44)
    for idx, (yc, ylen) in enumerate([(-0.98, 0.63), (-0.34, 0.63), (0.28, 0.58)]):
        add_pillow_cushion(f"seat_main_{idx}", (0.77, ylen, 0.19), (0.285, yc, 0.335), linen, crown=0.026, subdiv=1)

    # Deep L-chaise cushion (x = -0.90..0.67, y = 0.57..1.33)
    add_pillow_cushion("seat_chaise", (1.57, 0.76, 0.19), (-0.115, 0.95, 0.335), linen, crown=0.028, subdiv=1)

    # 4 plush reclined backrest cushions
    for idx, (yc, ylen) in enumerate([(-0.98, 0.62), (-0.34, 0.62), (0.28, 0.58), (0.94, 0.72)]):
        add_pillow_cushion(f"back_cushion_{idx}", (0.22, ylen, 0.42), (0.56, yc, 0.62), linen, crown=0.024, rot_deg=(0, 14, 0), subdiv=1)

    # Accent throw pillows (3 dusty blue + 2 warm sand) layered along corners & seats
    add_throw_pillow("pillow_corner_fp_blue", (0.44, 0.14, 0.42), (0.38, -1.16, 0.59), (14, 18, 38), blue_pillow)
    add_throw_pillow("pillow_corner_fp_sand", (0.42, 0.13, 0.39), (0.34, -0.92, 0.57), (8, 22, 16), sand_pillow)
    add_throw_pillow("pillow_mid_blue", (0.44, 0.14, 0.41), (0.41, 0.12, 0.58), (12, 10, -8), blue_pillow)
    add_throw_pillow("pillow_chaise_blue", (0.46, 0.15, 0.43), (0.38, 1.15, 0.59), (14, -18, -32), blue_pillow)
    add_throw_pillow("pillow_chaise_sand", (0.42, 0.13, 0.39), (0.35, 0.88, 0.57), (10, 18, -14), sand_pillow)

    # Chunky knitted blanket draped organically over the front of the chaise
    add_draped_blanket("chaise_knit_throw", (-0.90, -0.25), (0.60, 1.30), 0.442, -0.895, 0.08, knit_throw)

    export_glb("modular_linen_sectional.glb")


# ---------------------------------------------------------------------------
# 10. Cognac leather wingback armchair + footrest ottoman (0.86 x 1.32 x 0.98 m, front +Y)
# ---------------------------------------------------------------------------
def build_cognac_lounge_armchair():
    reset_scene()
    leather = make_mat("CognacLeather", "#9e5b34", roughness=0.40, metallic=0.03)
    leather_shell = make_mat("CognacLeatherOuter", "#854927", roughness=0.46, metallic=0.02)
    steel = make_mat("MatteBlackSwivel", "#1d1f21", roughness=0.36, metallic=0.82)
    blue_pillow = make_mat("DustyBlueLumbar", "#6e899e", roughness=0.89)
    knit_throw = make_mat("ArmchairKnitThrow", "#e6ddce", roughness=0.95)

    # Chair center around (0, -0.20), ottoman center at (0, +0.64)
    cy = -0.20

    # Swivel 4-star matte black base under chair
    add_cyl("chair_pedestal", 0.024, 0.25, (0, cy, 0.21), steel, verts=16)
    for ang_deg in (45, 135, 225, 315):
        a = math.radians(ang_deg)
        add_tube_curve(f"chair_star_{ang_deg}", [
            (0, cy, 0.085),
            (0.28 * math.cos(a), cy + 0.28 * math.sin(a), 0.018),
            (0.32 * math.cos(a), cy + 0.32 * math.sin(a), 0.008),
        ], 0.012, steel, res=3)

    # Sculpted curved cognac seat shell + thick plush seat cushion
    add_pillow_cushion("chair_seat_shell", (0.72, 0.64, 0.09), (0, cy, 0.365), leather_shell, crown=0.010, rot_deg=(-7, 0, 0), subdiv=1)
    add_pillow_cushion("chair_seat_cushion", (0.62, 0.56, 0.13), (0, cy + 0.02, 0.435), leather, crown=0.024, rot_deg=(-7, 0, 0), subdiv=1)

    # Reclined tall wingback backrest (curved smoothly around -Y back + flared side wings)
    bm = bmesh.new()
    u_steps, v_steps = 20, 12
    grid_front, grid_back = [], []
    for iu in range(u_steps + 1):
        u = (iu / u_steps) * 2.0 - 1.0  # -1..1 width
        col_f, col_b = [], []
        for iv in range(v_steps + 1):
            v = iv / v_steps  # 0 (seat) -> 1 (headrest top)
            z = 0.41 + v * 0.56
            # Wingback flair: wider & curving forward at z=0.72..0.97 (v=0.55..0.95)
            wing_curve = math.sin(min(1.0, max(0.0, (v - 0.35) / 0.55)) * math.pi * 0.85)
            half_w = 0.31 + 0.065 * wing_curve - 0.04 * (v ** 2.2)
            x = u * half_w
            # Reclined backward along -Y with subtle wrap-around curve forward at edges
            recline_y = cy - 0.23 - 0.15 * v
            wrap_y = (u * u) * (0.055 + 0.11 * wing_curve)
            thick = 0.055 + 0.025 * (1.0 - abs(u)) * math.sin(v * math.pi)
            y_f = recline_y + wrap_y + thick * 0.5
            y_b = recline_y + wrap_y - thick * 0.5
            col_f.append(bm.verts.new((x, y_f, z)))
            col_b.append(bm.verts.new((x, y_b, z)))
        grid_front.append(col_f)
        grid_back.append(col_b)
    for iu in range(u_steps):
        for iv in range(v_steps):
            bm.faces.new((grid_front[iu][iv], grid_front[iu + 1][iv], grid_front[iu + 1][iv + 1], grid_front[iu][iv + 1]))
            bm.faces.new((grid_back[iu][iv], grid_back[iu][iv + 1], grid_back[iu + 1][iv + 1], grid_back[iu + 1][iv]))
    for iu in range(u_steps):
        bm.faces.new((grid_front[iu][0], grid_back[iu][0], grid_back[iu + 1][0], grid_front[iu + 1][0]))
        bm.faces.new((grid_front[iu][-1], grid_front[iu + 1][-1], grid_back[iu + 1][-1], grid_back[iu][-1]))
    for iv in range(v_steps):
        bm.faces.new((grid_front[0][iv], grid_front[0][iv + 1], grid_back[0][iv + 1], grid_back[0][iv]))
        bm.faces.new((grid_front[-1][iv], grid_back[-1][iv], grid_back[-1][iv + 1], grid_front[-1][iv + 1]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.001)
    bmesh_data = bpy.data.meshes.new("WingbackMesh")
    bm.to_mesh(bmesh_data)
    bm.free()
    wingback = bpy.data.objects.new("chair_wingback", bmesh_data)
    bpy.context.collection.objects.link(wingback)
    assign_mat(wingback, leather)
    shade_smooth(wingback)

    # Padded sweeping cognac armrests on left & right
    for sx in (-1, 1):
        add_pillow_cushion(f"arm_{sx}", (0.11, 0.50, 0.16), (sx * 0.34, cy + 0.01, 0.52), leather, crown=0.015, rot_deg=(-5, sx * 8, 0), subdiv=1)

    # Dusty-blue lumbar cushion nestled against wingback
    add_throw_pillow("lumbar_blue", (0.42, 0.13, 0.28), (0, cy - 0.12, 0.58), (-20, 0, 0), blue_pillow)

    # Soft cream knitted throw draped casually across right armrest (+X), raised clear above armrest crown
    add_draped_blanket("arm_knit_throw", (0.28, 0.42), (cy - 0.14, cy + 0.20), 0.638, 0.432, 0.24, knit_throw, rib_freq=22.0)

    # Matching cognac footrest ottoman centered at (0, +0.62)
    oy = 0.62
    add_cyl("otto_pedestal", 0.018, 0.23, (0, oy, 0.19), steel, verts=16)
    for ang_deg in (45, 135, 225, 315):
        a = math.radians(ang_deg)
        add_tube_curve(f"otto_star_{ang_deg}", [
            (0, oy, 0.075),
            (0.20 * math.cos(a), oy + 0.20 * math.sin(a), 0.016),
            (0.23 * math.cos(a), oy + 0.23 * math.sin(a), 0.008),
        ], 0.010, steel, res=3)
    add_pillow_cushion("otto_cushion", (0.50, 0.38, 0.11), (0, oy, 0.365), leather, crown=0.020, rot_deg=(7, 0, 0), subdiv=1)

    export_glb("cognac_lounge_armchair.glb")


# ---------------------------------------------------------------------------
# 11. Brushed-brass arc floor lamp (0.42 x 1.12 x 2.12 m, arcing toward +Y)
# ---------------------------------------------------------------------------
def build_brass_arc_floor_lamp():
    reset_scene()
    brass = make_mat("BrushedBrassLamp", "#caa459", roughness=0.24, metallic=0.88)
    led = make_mat("WarmBulbGlow", "#fff0cb", roughness=0.25, emission_hex="#ffd282", emission_strength=3.0)

    # Weighted round brass floor base at y = -0.39
    by = -0.39
    add_cyl("floor_base", 0.17, 0.042, (0, by, 0.021), brass, verts=28, bevel=0.005)
    add_cyl("base_collar", 0.026, 0.04, (0, by, 0.055), brass, verts=18, bevel=0.003)

    # Graceful sweeping brass arc tube from (0, -0.39, 0.05) -> top arch -> (0, +0.55, 1.94)
    arc_pts = [(0, by, 0.05), (0, by, 1.48)]
    steps = 22
    y_c = 0.08
    r_arch = 0.47
    z_spring = 1.48
    for i in range(1, steps + 1):
        t = i / steps
        ang = math.pi * (1.0 - t * 0.92)  # pi -> ~0.08*pi
        py = y_c + r_arch * math.cos(ang) * (-1.0)
        pz = z_spring + 0.64 * math.sin(ang)
        arc_pts.append((0, py, pz))
    # Fix sign so from y = -0.39 (y_c - r_arch) curving UP & forward to y = +0.55 (y_c + r_arch)
    arc_pts = [(0, by, 0.05), (0, by, z_spring)]
    for i in range(1, steps + 1):
        t = i / steps
        ang = t * math.pi * 0.92
        py = y_c - r_arch * math.cos(ang)
        pz = z_spring + 0.64 * math.sin(ang)
        arc_pts.append((0, py, pz))
    tip_y, tip_z = arc_pts[-1][1], arc_pts[-1][2]
    arc_pts.append((0, tip_y, tip_z - 0.06))
    add_tube_curve("arc_stem", arc_pts, 0.011, brass, res=4)

    # Brushed-brass hemispherical dome shade hanging at (0, tip_y, tip_z - 0.14)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=0.185, location=(0, tip_y, tip_z - 0.14))
    dome = bpy.context.active_object
    dome.name = "brass_dome"
    bm = bmesh.new()
    bm.from_mesh(dome.data)
    for v in list(bm.verts):
        if v.co.z < -0.01:
            v.co.z = 0.0
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.002)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(dome.data)
    bm.free()
    dome.scale = (1.0, 1.0, 0.88)
    bpy.ops.object.transform_apply(scale=True)
    assign_mat(dome, brass)
    shade_smooth(dome)

    # Glowing inner diffuser bulb under dome
    add_cyl("lamp_bulb_diffuser", 0.155, 0.012, (0, tip_y, tip_z - 0.145), led, verts=24)

    export_glb("brass_arc_floor_lamp.glb")


# ---------------------------------------------------------------------------
# 12. Curved cream bouclé bar stool with oak legs + brass footrest (0.46 x 0.46 x 0.90 m, front -Y)
# ---------------------------------------------------------------------------
def build_boucle_bar_stool():
    reset_scene()
    boucle = make_mat("StoolBoucle", "#efe8dc", roughness=0.92)
    oak = make_mat("StoolOakLegs", "#c29868", roughness=0.55)
    brass = make_mat("StoolBrassRest", "#caa459", roughness=0.25, metallic=0.86)

    # Plump rounded cream bouclé seat cushion (z = 0.61..0.678)
    bpy.ops.mesh.primitive_cylinder_add(vertices=28, radius=0.205, depth=0.072, location=(0, -0.01, 0.644))
    seat = bpy.context.active_object
    seat.name = "stool_seat"
    seat.scale = (1.02, 0.96, 1.0)
    bpy.ops.object.transform_apply(scale=True)
    add_bevel(seat, width=0.020, segments=2)
    bpy.ops.object.convert(target="MESH")
    assign_mat(seat, boucle)
    shade_smooth(seat)

    # Curved low crescent cream bouclé backrest hugging +Y & sides (z = 0.70..0.89)
    bm = bmesh.new()
    u_steps, v_steps = 20, 7
    arc_deg, r_mid, half_t, z0, z1 = 158.0, 0.195, 0.030, 0.70, 0.888
    outer_ring, inner_ring = [], []
    for iu in range(u_steps + 1):
        t = iu / u_steps
        ang = math.radians(-arc_deg / 2.0 + t * arc_deg)
        nx, ny = math.sin(ang), math.cos(ang)
        t_cur = half_t * (0.65 + 0.35 * (math.sin(t * math.pi) ** 0.35))
        col_o, col_i = [], []
        for iv in range(v_steps + 1):
            tv = iv / v_steps
            z = z0 + tv * (z1 - z0)
            bulge = math.sin(tv * math.pi) ** 0.4
            ro, ri = r_mid + t_cur * bulge, r_mid - t_cur * bulge
            col_o.append(bm.verts.new((nx * ro, ny * ro + 0.012, z)))
            col_i.append(bm.verts.new((nx * ri, ny * ri + 0.012, z)))
        outer_ring.append(col_o)
        inner_ring.append(col_i)
    for iu in range(u_steps):
        for iv in range(v_steps):
            bm.faces.new((outer_ring[iu][iv], outer_ring[iu + 1][iv], outer_ring[iu + 1][iv + 1], outer_ring[iu][iv + 1]))
            bm.faces.new((inner_ring[iu][iv], inner_ring[iu][iv + 1], inner_ring[iu + 1][iv + 1], inner_ring[iu + 1][iv]))
    for iu in range(u_steps):
        bm.faces.new((outer_ring[iu][0], inner_ring[iu][0], inner_ring[iu + 1][0], outer_ring[iu + 1][0]))
        bm.faces.new((outer_ring[iu][-1], outer_ring[iu + 1][-1], inner_ring[iu + 1][-1], inner_ring[iu][-1]))
    for iv in range(v_steps):
        bm.faces.new((outer_ring[0][iv], outer_ring[0][iv + 1], inner_ring[0][iv + 1], inner_ring[0][iv]))
        bm.faces.new((outer_ring[-1][iv], inner_ring[-1][iv], inner_ring[-1][iv + 1], outer_ring[-1][iv + 1]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.001)
    mesh = bpy.data.meshes.new("StoolBackMesh")
    bm.to_mesh(mesh)
    bm.free()
    back = bpy.data.objects.new("stool_back", mesh)
    bpy.context.collection.objects.link(back)
    assign_mat(back, boucle)
    shade_smooth(back)

    # 4 tapered splayed warm-oak legs + stretchers + brass front footrest
    for lname, p0, p1 in [
        ("leg_fl", (-0.195, -0.185, 0.0), (-0.145, -0.135, 0.618)),
        ("leg_fr", (0.195, -0.185, 0.0), (0.145, -0.135, 0.618)),
        ("leg_rl", (-0.195, 0.185, 0.0), (-0.145, 0.135, 0.618)),
        ("leg_rr", (0.195, 0.185, 0.0), (0.145, 0.135, 0.618)),
    ]:
        add_tube_curve(lname, [p0, p1], 0.0145, oak, res=3)

    # Underseat rails + side oak stretchers + rear oak stretcher + brass front footrest
    for name, pts, mat, rad in [
        ("under_l", [(-0.145, -0.135, 0.605), (-0.145, 0.135, 0.605)], oak, 0.012),
        ("under_r", [(0.145, -0.135, 0.605), (0.145, 0.135, 0.605)], oak, 0.012),
        ("stretcher_l", [(-0.177, -0.167, 0.22), (-0.177, 0.167, 0.22)], oak, 0.010),
        ("stretcher_r", [(0.177, -0.167, 0.22), (0.177, 0.167, 0.22)], oak, 0.010),
        ("stretcher_back", [(-0.177, 0.167, 0.22), (0.177, 0.167, 0.22)], oak, 0.010),
        ("brass_footrest", [(-0.177, -0.167, 0.22), (0.177, -0.167, 0.22)], brass, 0.0105),
    ]:
        add_tube_curve(name, pts, rad, mat, res=3)

    # 2 slim oak rear backrest posts
    for sx in (-1, 1):
        ang = math.radians(sx * 30.0)
        add_tube_curve(f"post_{sx}", [
            (sx * 0.145, 0.135, 0.605),
            (math.sin(ang) * 0.215, math.cos(ang) * 0.215 + 0.012, 0.775),
        ], 0.011, oak, res=3)

    export_glb("boucle_bar_stool.glb")


# ---------------------------------------------------------------------------
# 13. Floating oak wall shelves with ceramics, books & trailing greenery (0.22 x 0.84 x 1.10 m, against -X wall)
# ---------------------------------------------------------------------------
def add_lathe_vessel(name, profile_rz, center, mat, segs=22):
    bm = bmesh.new()
    rings = []
    for r, z in profile_rz:
        if r < 1e-4:
            rings.append([bm.verts.new((center[0], center[1], center[2] + z))])
        else:
            ring = []
            for i in range(segs):
                a = 2.0 * math.pi * i / segs
                ring.append(bm.verts.new((center[0] + r * math.cos(a), center[1] + r * math.sin(a), center[2] + z)))
            rings.append(ring)
    for k in range(len(rings) - 1):
        r0, r1 = rings[k], rings[k + 1]
        if len(r0) == 1 and len(r1) > 1:
            for i in range(segs):
                bm.faces.new((r0[0], r1[(i + 1) % segs], r1[i]))
        elif len(r1) == 1 and len(r0) > 1:
            for i in range(segs):
                bm.faces.new((r0[i], r0[(i + 1) % segs], r1[0]))
        elif len(r0) > 1 and len(r1) > 1:
            for i in range(segs):
                ni = (i + 1) % segs
                bm.faces.new((r0[i], r0[ni], r1[ni], r1[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name + "Mesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    assign_mat(obj, mat)
    shade_smooth(obj)
    return obj


def build_shelf_ceramics_decor():
    reset_scene()
    oak = make_mat("WarmOakShelf", "#c8a071", roughness=0.54)
    cream = make_mat("MatteCreamCeramic", "#ede6da", roughness=0.68)
    sand = make_mat("SandStoneCeramic", "#d6c8b6", roughness=0.74)
    blue = make_mat("DustyBlueGlaze", "#6f8e9f", roughness=0.26, metallic=0.05)
    book_a = make_mat("ShelfBookA", "#e5ddd0", roughness=0.88)
    book_b = make_mat("ShelfBookB", "#d3c9b8", roughness=0.88)
    pages = make_mat("ShelfBookPages", "#f7f3eb", roughness=0.92)
    leaf_mat = make_mat("TrailingGreenery", "#526c47", roughness=0.72)

    # 3 floating oak shelves stacked at z = 0.022, 0.40, 0.78
    for idx, sz in enumerate((0.022, 0.40, 0.78)):
        add_box(f"oak_shelf_{idx}", (0.22, 0.84, 0.044), (0, 0, sz), oak, bevel=0.005, segments=2)

    # Top shelf (top face at z = 0.802): tall cream ceramic amphora + round sand vase + trailing ivy pot
    add_lathe_vessel("tall_cream_vase", [
        (0.001, 0.0), (0.052, 0.0), (0.078, 0.11), (0.068, 0.19), (0.030, 0.23), (0.032, 0.28), (0.024, 0.28), (0.024, 0.22)
    ], (0.01, 0.14, 0.802), cream)
    add_lathe_vessel("round_sand_vase", [
        (0.001, 0.0), (0.048, 0.0), (0.082, 0.08), (0.072, 0.14), (0.034, 0.17), (0.036, 0.19), (0.026, 0.19), (0.026, 0.14)
    ], (-0.01, 0.29, 0.802), sand)
    add_lathe_vessel("plant_pot", [
        (0.001, 0.0), (0.055, 0.0), (0.068, 0.13), (0.062, 0.13), (0.052, 0.02)
    ], (0.01, -0.26, 0.802), cream)

    # Bushy crown + 4 trailing leafy vine stems cascading from plant pot down past middle shelf
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=0.072, location=(0.02, -0.26, 0.94))
    crown = bpy.context.active_object
    crown.scale = (1.1, 1.15, 0.85)
    bpy.ops.object.transform_apply(scale=True)
    assign_mat(crown, leaf_mat)
    shade_smooth(crown)

    vines = [
        [(0.04, -0.27, 0.92), (0.10, -0.29, 0.84), (0.13, -0.31, 0.71), (0.12, -0.33, 0.56), (0.11, -0.32, 0.45)],
        [(0.06, -0.23, 0.91), (0.11, -0.21, 0.80), (0.12, -0.19, 0.66), (0.11, -0.20, 0.52)],
        [(0.03, -0.31, 0.92), (0.08, -0.35, 0.81), (0.10, -0.37, 0.67)],
        [(0.06, -0.26, 0.94), (0.12, -0.25, 0.85), (0.13, -0.24, 0.74), (0.12, -0.26, 0.61)],
    ]
    for v_idx, pts in enumerate(vines):
        add_tube_curve(f"vine_{v_idx}", pts, 0.004, leaf_mat, res=2)
        for p_idx, (lx, ly, lz) in enumerate(pts[1:]):
            bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.018, location=(lx, ly, lz))
            lf = bpy.context.active_object
            lf.name = f"leaf_{v_idx}_{p_idx}"
            lf.scale = (0.45, 1.15, 0.85)
            lf.rotation_euler = (0.3 * p_idx, 0.4, 0.6 * v_idx)
            bpy.ops.object.transform_apply(rotation=True, scale=True)
            assign_mat(lf, leaf_mat)
            shade_smooth(lf)

    # Middle shelf (z = 0.422): 4 upright art books + sand vessel
    for bi in range(4):
        by = 0.08 + bi * 0.038
        bh = 0.24 - 0.015 * (bi % 2)
        mat = book_a if bi % 2 == 0 else book_b
        add_box(f"upright_book_{bi}", (0.15, 0.028, bh), (0.0, by, 0.422 + bh / 2.0), mat, bevel=0.002, segments=1)
    add_lathe_vessel("mid_vessel", [
        (0.001, 0.0), (0.045, 0.0), (0.065, 0.07), (0.035, 0.14), (0.028, 0.14), (0.028, 0.10)
    ], (0.0, -0.18, 0.422), cream)

    # Bottom shelf (z = 0.044): dusty-blue glazed bowl + 2 flat stacked books
    add_lathe_vessel("blue_bowl", [
        (0.001, 0.0), (0.048, 0.0), (0.088, 0.045), (0.092, 0.082), (0.082, 0.082), (0.076, 0.045), (0.001, 0.015)
    ], (0.01, 0.16, 0.044), blue)
    add_box("flat_book_1", (0.17, 0.23, 0.026), (0.0, -0.17, 0.044 + 0.013), book_b, bevel=0.002, segments=1)
    add_box("flat_book_2", (0.15, 0.20, 0.022), (0.0, -0.17, 0.044 + 0.037), pages, bevel=0.002, segments=1)

    export_glb("shelf_ceramics_decor.glb")


# ---------------------------------------------------------------------------
# 14. Vorwerk Thermomix TM7 black (0.26 x 0.39 x 0.34 m, front +Y)
# ---------------------------------------------------------------------------
def build_thermomix_tm7_black():
    reset_scene()
    matte_black = make_mat("TM7MatteBlack", "#1b1c1e", roughness=0.42, metallic=0.08)
    rib_black = make_mat("TM7ShellBlack", "#17181a", roughness=0.38, metallic=0.10)
    steel = make_mat("TM7StainlessRim", "#c6c9cc", roughness=0.22, metallic=0.88)
    screen_glass = make_mat("TM7TouchGlass", "#0b0d0f", roughness=0.06, metallic=0.12)
    screen_green = make_mat("TM7ScreenGreen", "#2ea853", roughness=0.25, emission_hex="#28a84f", emission_strength=0.95)
    screen_white = make_mat("TM7ScreenText", "#e6efe8", roughness=0.25, emission_hex="#dff0e3", emission_strength=0.75)
    lid_cap = make_mat("TM7MeasuringCap", "#25272a", roughness=0.14, metallic=0.06)

    # 4 low non-slip rubber feet (z = 0..0.008)
    for fx, fy in [(-0.092, -0.13), (0.092, -0.13), (-0.088, 0.13), (0.088, 0.13)]:
        add_cyl(f"foot_{fx}_{fy}", 0.015, 0.008, (fx, fy, 0.004), rib_black, verts=12)

    # Sleek sculpted low TM7 base plinth (rear cradle + tapered front apron toward +Y)
    add_box("base_rear", (0.245, 0.24, 0.092), (0, -0.055, 0.052), matte_black, bevel=0.014, segments=2)
    add_box("base_front", (0.232, 0.14, 0.062), (0, 0.095, 0.037), matte_black, bevel=0.012, segments=2, rot_deg=(7, 0, 0))
    add_cyl("cradle_collar", 0.096, 0.028, (0, -0.055, 0.096), matte_black, verts=28, bevel=0.004)

    # Floating 10-inch tilted glossy touchscreen at front (+Y, facing +Y & slightly up)
    ang_deg = -52.0
    ang = math.radians(52.0)
    ny, nz = math.sin(ang), math.cos(ang)  # face normal for rot_deg=(-52,0,0)
    sx, sy, sz = 0.0, 0.132, 0.108
    # Neck bracket connecting base to floating display
    add_box("screen_neck", (0.11, 0.038, 0.045), (0, 0.112, 0.082), rib_black, bevel=0.004, segments=1)
    # Slim matte bezel + glossy screen glass
    add_box("screen_bezel", (0.214, 0.130, 0.014), (sx, sy, sz), matte_black, bevel=0.004, segments=2, rot_deg=(ang_deg, 0, 0))
    add_box("screen_glass", (0.202, 0.120, 0.004), (sx, sy + 0.0072 * ny, sz + 0.0072 * nz), screen_glass, bevel=0.001, segments=1, rot_deg=(ang_deg, 0, 0))
    # Subtle dark-mode UI ring + mode bar on screen
    add_cyl("ui_green_ring", 0.026, 0.002, (sx, sy + 0.0094 * ny, sz + 0.0094 * nz), screen_green, verts=24, rot_deg=(ang_deg, 0, 0))
    add_cyl("ui_inner_disc", 0.021, 0.0025, (sx, sy + 0.0098 * ny, sz + 0.0098 * nz), screen_glass, verts=20, rot_deg=(ang_deg, 0, 0))
    add_box("ui_status_bar", (0.048, 0.010, 0.002), (sx, sy + 0.0098 * ny, sz + 0.0098 * nz), screen_white, rot_deg=(ang_deg, 0, 0))

    # Matte-black insulated tapered mixing bowl centered at (0, -0.055, z=0.095..0.285)
    by = -0.055
    add_lathe_vessel("insulated_bowl", [
        (0.001, 0.0), (0.084, 0.0), (0.090, 0.035), (0.103, 0.175), (0.105, 0.190),
        (0.096, 0.190), (0.093, 0.165), (0.001, 0.020),
    ], (0, by, 0.095), rib_black, segs=28)

    # Signature TM7 vertical thermal ribs around the insulated shell
    for i in range(20):
        theta = 2.0 * math.pi * i / 20.0
        rm = 0.096
        rx = math.cos(theta) * rm
        ry = by + math.sin(theta) * rm
        tilt_x = math.sin(theta) * 5.2
        tilt_y = -math.cos(theta) * 5.2
        add_box(f"bowl_rib_{i}", (0.007, 0.007, 0.155), (rx, ry, 0.192), matte_black, rot_deg=(tilt_x, tilt_y, math.degrees(theta)))

    # Brushed stainless-steel upper mixing bowl rim peeking above black shell
    add_lathe_vessel("steel_bowl_rim", [
        (0.094, 0.0), (0.102, 0.0), (0.103, 0.010), (0.093, 0.010),
    ], (0, by, 0.282), steel, segs=28)

    # Integrated matte-black ergonomic right-side handle (+X)
    add_tube_curve("bowl_handle", [
        (0.094, by, 0.262),
        (0.126, by, 0.256),
        (0.130, by, 0.192),
        (0.118, by, 0.135),
        (0.088, by, 0.128),
    ], 0.012, matte_black, res=3)

    # Flat matte-black locking lid + smoked measuring cap (z = 0.290..0.340)
    add_cyl("tm7_lid", 0.106, 0.018, (0, by, 0.299), matte_black, verts=28, bevel=0.005)
    add_cyl("tm7_lid_ring", 0.044, 0.010, (0, by, 0.311), rib_black, verts=22, bevel=0.003)
    add_cyl("tm7_measuring_cup", 0.036, 0.026, (0, by, 0.326), lid_cap, verts=22, bevel=0.004)

    export_glb("thermomix_tm7_black.glb")


def main():
    build_oak_plinth_coffee_table()
    build_floating_oak_media_console()
    build_knitted_pouf()
    build_stump_side_table()
    build_coffee_table_books()
    build_oak_x_dining_table()
    build_boucle_dining_chair()
    build_wave_pendant_lamp()
    build_modular_linen_sectional()
    build_cognac_lounge_armchair()
    build_brass_arc_floor_lamp()
    build_boucle_bar_stool()
    build_shelf_ceramics_decor()
    build_thermomix_tm7_black()
    print("All 14 custom Stodola GLB assets built successfully.")


if __name__ == "__main__":
    main()
