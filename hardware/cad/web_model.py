"""The balance board as one GLB for the app's 3D viewer (About page).

Exports the assembled model, merges each part into a single mesh, gives the wood, grip and foam
surfaces texture coordinates and small generated textures, assigns PBR materials, scales to
metres and adds two animations, "explode" and "assemble", that move the parts between the
assembled and exploded layouts of balance_board.py. Also prints the exploded positions of the
sensors and the ESP32 for the viewer's labels.

Needs CadQuery 2.x, NumPy and Pillow:  python web_model.py
Writes frontend/src/assets/board/balance-board.glb.
"""

import io
import json
import math
import struct
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

import balance_board as b

OUT = Path(__file__).resolve().parents[2] / "frontend/src/assets/board/balance-board.glb"
TOLERANCE, ANGULAR_TOLERANCE = 0.12, 0.2   # mm, rad: smooth at viewer size, small file
EXPLODE_SECONDS = 1.1
RNG = np.random.default_rng(7)


def srgb(hex_colour):
    """Hex sRGB to linear RGBA, as glTF base colours are linear."""
    channels = [((hex_colour >> shift) & 0xFF) / 255 for shift in (16, 8, 0)]
    return [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in channels] + [1.0]


# Material per part-name prefix: colour, metallic, roughness, optional texture.
MATERIALS = {
    "ply_edge": (0xF0DDB4, 0.0, 0.7, "ply_edge"),
    "ply_top": (0xDCC09A, 0.0, 0.6, "plywood"),
    "ply_bottom": (0xB98B66, 0.0, 0.65, "plywood"),
    "grip": (0x343436, 0.0, 0.95, "grip"),
    "black_plastic": (0x1B1C1E, 0.0, 0.55, None),
    "screw": (0xC8CBD0, 1.0, 0.32, None),
    "wood": (0xC79C6B, 0.0, 0.6, "wood"),
    "foam": (0x7D8B93, 0.0, 1.0, "foam"),
    "sensor_blue": (0x1F5FA8, 0.0, 0.45, None),
    "transducer": (0xC9CCD0, 0.9, 0.32, None),
    "dark_mesh": (0x2A2B2E, 0.0, 0.9, None),
    "header": (0x18191B, 0.0, 0.6, None),
    "standoff": (0xE8E6DF, 0.0, 0.55, None),
    "esp_board": (0x1B1F27, 0.0, 0.5, None),
    "esp_module": (0x1F4F8C, 0.0, 0.5, None),
    "steel": (0xC8CBD0, 0.9, 0.28, None),
    "coin": (0xA9ADB2, 0.85, 0.38, None),
}
PART_MATERIALS = [
    ("board_plate_top", "ply_top"), ("board_plate_bottom", "ply_bottom"), ("board_plate", "ply_edge"), ("board_grip", "grip"), ("board_dome", "black_plastic"), ("board_bolts", "screw"),
    ("ring_wood", "wood"), ("foam_cap", "foam"), ("counterweight", "coin"),
    ("_pcb", "sensor_blue"), ("_transducer", "transducer"), ("_mesh", "dark_mesh"), ("_header", "header"),
    ("_standoff", "standoff"), ("esp32_module", "esp_module"), ("esp32_shield", "steel"), ("esp32_usb", "steel"),
]


def material_for(name):
    if name == "esp32_pcb":
        return "esp_board"
    return next(material for key, material in PART_MATERIALS if key in name)


# --- Generated textures ---------------------------------------------------------------------

def tileable(array, blur):
    """Blurs with wrap-around, so the texture repeats without a visible edge."""
    size = array.shape[0]
    tiled = Image.fromarray((np.tile(array, (3, 3)) * 255).clip(0, 255).astype(np.uint8))
    if blur:
        tiled = tiled.filter(ImageFilter.GaussianBlur(blur))
    return np.asarray(tiled, dtype=np.float32)[size:2 * size, size:2 * size] / 255


def smooth_noise(size, scale):
    small = RNG.random((size // scale, size // scale))
    tiled = Image.fromarray((np.tile(small, (3, 3)) * 255).astype(np.uint8)).resize((3 * size, 3 * size), Image.BICUBIC)
    return np.asarray(tiled, dtype=np.float32)[size:2 * size, size:2 * size] / 255


def wood_texture(size, grain, rings):
    """Grain running along U: wavy dark lines over a soft base, tiling in both directions."""
    v = np.linspace(0, 1, size, endpoint=False)[:, None]
    u = np.linspace(0, 1, size, endpoint=False)[None, :]
    warp = 0.012 * np.sin(2 * np.pi * (u + 0.3)) + 0.03 * (smooth_noise(size, 64) - 0.5)
    lines = 0.5 + 0.5 * np.sin(2 * np.pi * rings * (v + warp))
    shade = 1 - grain * lines ** 4 - 0.03 * smooth_noise(size, 8)
    return Image.fromarray((np.clip(shade, 0, 1) * 255).astype(np.uint8)).convert("RGB")


def ply_texture(size, layers):
    """Edge of the plywood: stacked layers along V, alternately light and darker, with thin glue lines."""
    v = np.linspace(0, layers, size, endpoint=False)[:, None]
    glue = np.exp(-((v - np.round(v)) / 0.07) ** 2)
    shade = 1 - 0.09 * (np.floor(v) % 2) - 0.22 * glue - 0.08 * smooth_noise(size, 32)
    return Image.fromarray((np.clip(shade, 0, 1) * 255).astype(np.uint8)).convert("RGB")


def speckle_texture(size, amount, blur):
    noise = tileable(RNG.random((size, size)), blur)
    noise = (noise - noise.mean()) / (noise.std() + 1e-6) * 0.2 + 0.5
    return Image.fromarray(((1 - amount + 2 * amount * np.clip(noise, 0, 1)) * 255).astype(np.uint8)).convert("RGB")


TEXTURES = {
    # name: (image, millimetres covered by one tile)
    "ply_edge": (ply_texture(256, 6), b.PLATE_THICKNESS),
    "plywood": (wood_texture(512, 0.06, 26), 200.0),
    "wood": (wood_texture(512, 0.1, 20), 120.0),
    "grip": (speckle_texture(256, 0.18, 0.5), 30.0),
    "foam": (speckle_texture(256, 0.05, 0.8), 25.0),
}


def tiles_around(kind):
    """Whole tiles around a ring (at its 120 mm mid radius), so the wrap has no seam."""
    if kind == "ply_edge":
        return 10
    return max(1, round(2 * math.pi * 120 / TEXTURES[kind][1]))


def texture_coordinates(kind, positions):
    """UVs in tiles: flat parts project from above, rings wrap around the axis."""
    x, y, z = positions.T
    tile = TEXTURES[kind][1]
    if kind in ("plywood", "grip"):
        return np.stack([x / tile, y / tile], axis=1)
    if kind == "ply_edge":
        # One tile over the thickness; around the rim it repeats every 120 mm or so.
        return np.stack([np.arctan2(y, x) / (2 * math.pi) * 10, (z - z.min()) / tile], axis=1)
    around = np.arctan2(y, x) / (2 * math.pi) * tiles_around(kind)
    return np.stack([around, (z + np.hypot(x, y)) / tile], axis=1)


# --- GLB in and out -------------------------------------------------------------------------

def read_glb(path):
    data = path.read_bytes()
    json_length = struct.unpack("<I", data[12:16])[0]
    gltf = json.loads(data[20:20 + json_length])
    binary = data[20 + json_length + 8:]
    return gltf, binary


def accessor_array(gltf, binary, index):
    accessor = gltf["accessors"][index]
    view = gltf["bufferViews"][accessor["bufferView"]]
    dtype = {5126: np.float32, 5125: np.uint32, 5123: np.uint16, 5121: np.uint8}[accessor["componentType"]]
    width = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}[accessor["type"]]
    start = view.get("byteOffset", 0) + accessor.get("byteOffset", 0)
    array = np.frombuffer(binary, dtype=dtype, count=accessor["count"] * width, offset=start)
    return array.reshape(-1, width) if width > 1 else array


def merged_mesh(gltf, binary, mesh_index):
    """All primitives of a mesh as one list of positions, normals and triangle indices."""
    positions, normals, indices, offset = [], [], [], 0
    for primitive in gltf["meshes"][mesh_index]["primitives"]:
        p = accessor_array(gltf, binary, primitive["attributes"]["POSITION"])
        n = accessor_array(gltf, binary, primitive["attributes"]["NORMAL"])
        i = accessor_array(gltf, binary, primitive["indices"]).astype(np.uint32)
        positions.append(p)
        normals.append(n)
        indices.append(i + offset)
        offset += len(p)
    return np.concatenate(positions), np.concatenate(normals), np.concatenate(indices)


def unseam(kind, positions, normals, indices, uvs):
    """Gives the triangles that cross the wrap seam their own copies of the vertices on the
    wrapped side, with U past the end, so the texture does not smear across them."""
    period = tiles_around(kind)
    triangles = indices.reshape(-1, 3).copy()
    u = uvs[triangles, 0]
    crossing = (u.max(axis=1) - u.min(axis=1)) > period / 2
    wrapped = np.unique(triangles[crossing][u[crossing] < 0])
    copies = {vertex: len(positions) + i for i, vertex in enumerate(wrapped)}
    seam_uvs = uvs[wrapped].copy()
    seam_uvs[:, 0] += period
    rows = triangles[crossing]
    for vertex, copy in copies.items():
        rows[rows == vertex] = copy
    triangles[crossing] = rows
    return (np.concatenate([positions, positions[wrapped]]), np.concatenate([normals, normals[wrapped]]),
            triangles.reshape(-1), np.concatenate([uvs, seam_uvs]))


class Writer:
    def __init__(self):
        self.blob = bytearray()
        self.gltf = {"asset": {"version": "2.0", "generator": "BalanceRehab hardware/cad/web_model.py"},
                     "buffers": [], "bufferViews": [], "accessors": []}

    def view(self, data, target=None):
        while len(self.blob) % 4:
            self.blob.append(0)
        view = {"buffer": 0, "byteOffset": len(self.blob), "byteLength": len(data)}
        if target:
            view["target"] = target
        self.blob += data
        self.gltf["bufferViews"].append(view)
        return len(self.gltf["bufferViews"]) - 1

    def accessor(self, array, kind, target=None, bounds=False):
        component = {np.dtype("float32"): 5126, np.dtype("uint32"): 5125, np.dtype("uint16"): 5123}[array.dtype]
        accessor = {"bufferView": self.view(array.tobytes(), target), "componentType": component,
                    "count": len(array), "type": kind}
        if bounds:
            accessor["min"] = array.min(axis=0).tolist() if array.ndim > 1 else [float(array.min())]
            accessor["max"] = array.max(axis=0).tolist() if array.ndim > 1 else [float(array.max())]
        self.gltf["accessors"].append(accessor)
        return len(self.gltf["accessors"]) - 1

    def save(self, path):
        self.gltf["buffers"] = [{"byteLength": len(self.blob)}]
        text = json.dumps(self.gltf, separators=(",", ":")).encode()
        text += b" " * (-len(text) % 4)
        self.blob += b"\0" * (-len(self.blob) % 4)
        total = 12 + 8 + len(text) + 8 + len(self.blob)
        path.write_bytes(struct.pack("<III", 0x46546C67, 2, total) + struct.pack("<I4s", len(text), b"JSON") + text
                         + struct.pack("<I4s", len(self.blob), b"BIN\0") + bytes(self.blob))


def ease(t):
    return 4 * t ** 3 if t < 0.5 else 1 - (-2 * t + 2) ** 3 / 2


def main():
    build = Path(__file__).parent / "build"
    build.mkdir(exist_ok=True)
    source = build / "web-source.glb"
    b.assembly(False).export(str(source), tolerance=TOLERANCE, angularTolerance=ANGULAR_TOLERANCE)
    gltf, binary = read_glb(source)

    out = Writer()
    material_names = list(MATERIALS)
    textures = list(TEXTURES)
    out.gltf["images"], out.gltf["textures"] = [], []
    out.gltf["samplers"] = [{"magFilter": 9729, "minFilter": 9987, "wrapS": 10497, "wrapT": 10497}]
    for name in textures:
        stream = io.BytesIO()
        TEXTURES[name][0].save(stream, "JPEG", quality=82)
        out.gltf["images"].append({"bufferView": out.view(stream.getvalue()), "mimeType": "image/jpeg"})
        out.gltf["textures"].append({"sampler": 0, "source": len(out.gltf["images"]) - 1})
    out.gltf["materials"] = []
    for name in material_names:
        colour, metallic, roughness, texture = MATERIALS[name]
        pbr = {"baseColorFactor": srgb(colour), "metallicFactor": metallic, "roughnessFactor": roughness}
        if texture:
            pbr["baseColorTexture"] = {"index": textures.index(texture)}
        out.gltf["materials"].append({"name": name, "pbrMetallicRoughness": pbr})

    root = gltf["nodes"][gltf["scenes"][0]["nodes"][0]]
    out.gltf["meshes"], out.gltf["nodes"] = [], [{"name": "balance_board", "rotation": root["rotation"],
                                                    "scale": [0.001] * 3, "children": []}]
    exploded = {name: shape.val().BoundingBox().center for name, shape, _ in b.parts(True)}
    assembled = {name: shape.val().BoundingBox().center for name, shape, _ in b.parts(False)}
    for child in root["children"]:
        node = gltf["nodes"][child]
        name = node["name"]
        positions, normals, indices = merged_mesh(gltf, binary, node["mesh"])
        material = material_for(name)
        texture = MATERIALS[material][3]
        attributes = {}
        if texture:
            uvs = texture_coordinates(texture, positions)
            if texture in ("wood", "foam", "ply_edge"):
                positions, normals, indices, uvs = unseam(texture, positions, normals, indices, uvs)
            attributes["TEXCOORD_0"] = out.accessor(uvs.astype(np.float32), "VEC2", 34962)
        attributes["POSITION"] = out.accessor(positions.astype(np.float32), "VEC3", 34962, bounds=True)
        attributes["NORMAL"] = out.accessor(normals.astype(np.float32), "VEC3", 34962)
        index_type = np.uint16 if len(positions) < 65536 else np.uint32
        primitive = {"attributes": attributes, "indices": out.accessor(indices.astype(index_type), "SCALAR", 34963),
                     "material": material_names.index(material)}
        out.gltf["meshes"].append({"name": name, "primitives": [primitive]})
        out.gltf["nodes"].append({"name": name, "mesh": len(out.gltf["meshes"]) - 1, "translation": [0.0, 0.0, 0.0]})
        out.gltf["nodes"][0]["children"].append(len(out.gltf["nodes"]) - 1)
    out.gltf["scenes"], out.gltf["scene"] = [{"nodes": [0]}], 0

    # Explode and assemble: each part slides along its own offset, eased, in the root's (CAD) axes.
    steps = 16
    times = np.array([EXPLODE_SECONDS * i / steps for i in range(steps + 1)], dtype=np.float32)
    time_accessor = out.accessor(times, "SCALAR", bounds=True)
    for animation_name, forward in (("explode", True), ("assemble", False)):
        animation = {"name": animation_name, "samplers": [], "channels": []}
        for node_index, node in enumerate(out.gltf["nodes"][1:], start=1):
            offset = np.array((exploded[node["name"]] - assembled[node["name"]]).toTuple(), dtype=np.float32)
            fractions = [ease(i / steps) for i in range(steps + 1)]
            values = np.array([offset * (f if forward else 1 - f) for f in fractions], dtype=np.float32)
            animation["samplers"].append({"input": time_accessor, "output": out.accessor(values, "VEC3"), "interpolation": "LINEAR"})
            animation["channels"].append({"sampler": len(animation["samplers"]) - 1, "target": {"node": node_index, "path": "translation"}})
        out.gltf.setdefault("animations", []).append(animation)

    OUT.parent.mkdir(parents=True, exist_ok=True)
    out.save(OUT)
    print(f"wrote {OUT} ({OUT.stat().st_size / 1e6:.2f} MB)")
    # Viewer label anchors: exploded part centres in the viewer's frame (metres, Y up).
    for name in [f"sensor_{side}_pcb" for side in b.SENSOR_NAMES] + ["esp32_pcb"]:
        c = exploded[name]
        print(f"{name}: {c.x / 1000:.4f}m {c.z / 1000:.4f}m {-c.y / 1000:.4f}m")


if __name__ == "__main__":
    main()
