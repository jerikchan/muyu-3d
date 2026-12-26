#!/usr/bin/env python3
"""Generate a minimalist zen wooden-fish (木鱼) GLB.

The mesh is extracted from a signed-distance field: a plump grounded body,
smooth striking dome, wrap-around sound slit, circular resonance holes, and a
hollow inner cavity. Output: public/models/muyu.glb
"""

from __future__ import annotations

import json
import math
import struct
from pathlib import Path

import fast_simplification
import numpy as np
from skimage.measure import marching_cubes

ROOT = Path(__file__).resolve().parents[1]
OUT_PATH = ROOT / "public" / "models" / "muyu.glb"

GRID = 228
BOUNDS = 1.28
FACE_TARGET = 24000
SIZE_BUDGET_KB = 1200
MIN_WALL = 0.18

# Authored object space: Y up, +Z striking face, +X right.
# Target silhouette ~ 2.00 wide, 1.45 tall, 1.85 deep.
RX = 1.00
RY = 0.78
RZ = 0.925
FLOOR_Y = -0.67
MOUTH_Y = -0.16
SLIT_HALF = 0.048
SLIT_DEPTH = 0.27
SLIT_MID = 0.76
SLIT_ARC = math.radians(28.0)
HOLE_RADIUS = 0.090
HOLE_HALF = 0.26
HOLE_SURFACE = 0.955
INNER_RADII = np.array([0.66, 0.40, 0.58], dtype=np.float64)
INNER_OFFSET = np.array([0.0, -0.04, -0.02], dtype=np.float64)


def length(v: np.ndarray) -> np.ndarray:
    return np.sqrt(np.sum(v * v, axis=-1))


def sd_ellipsoid(p: np.ndarray, r: np.ndarray) -> np.ndarray:
    k0 = length(p / r)
    k1 = length(p / (r * r))
    return k0 * (k0 - 1.0) / np.maximum(k1, 1e-8)


def op_smooth_union(a: np.ndarray, b: np.ndarray, k: float) -> np.ndarray:
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0.0, 1.0)
    return b * (1.0 - h) + a * h - k * h * (1.0 - h)


def op_smooth_subtract(a: np.ndarray, b: np.ndarray, k: float) -> np.ndarray:
    h = np.clip(0.5 - 0.5 * (a + b) / k, 0.0, 1.0)
    return a * (1.0 - h) + (-b) * h + k * h * (1.0 - h)


def op_smooth_intersect(a: np.ndarray, b: np.ndarray, k: float) -> np.ndarray:
    h = np.clip(0.5 - 0.5 * (b - a) / k, 0.0, 1.0)
    return b * (1.0 - h) + a * h + k * h * (1.0 - h)


def smoothstep(edge0: float, edge1: float, x: np.ndarray) -> np.ndarray:
    t = np.clip((x - edge0) / (edge1 - edge0 + 1e-12), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def sd_body(p: np.ndarray) -> np.ndarray:
    """Plump grounded body with a smooth dome and a compact tapered tail."""
    x = p[..., 0]
    y = p[..., 1]
    z = p[..., 2]

    rear = smoothstep(0.12, -0.88, z)
    front = smoothstep(-0.08, 0.70, z)
    taper_x = 1.0 - 0.10 * rear
    taper_y = 1.0 - 0.05 * rear
    dome = 1.0 + 0.02 * front * smoothstep(-0.10, 0.40, y)

    qx = x / taper_x
    qy = (y + 0.015) / (taper_y * dome)
    qz = z * (1.0 - 0.02 * front)
    body = sd_ellipsoid(np.stack([qx, qy, qz], axis=-1), np.array([RX, RY, RZ]))

    floor = FLOOR_Y - y
    return op_smooth_intersect(body, floor, 0.078)


def sd_inner_cavity(p: np.ndarray) -> np.ndarray:
    q = p - INNER_OFFSET
    return sd_ellipsoid(q, INNER_RADII)


def hole_frames() -> tuple[tuple[np.ndarray, np.ndarray], tuple[np.ndarray, np.ndarray]]:
    ang = SLIT_ARC
    left_axis = np.array([-math.sin(ang), 0.0, math.cos(ang)], dtype=np.float64)
    right_axis = np.array([math.sin(ang), 0.0, math.cos(ang)], dtype=np.float64)
    left = np.array(
        [-math.sin(ang) * HOLE_SURFACE, MOUTH_Y, math.cos(ang) * HOLE_SURFACE],
        dtype=np.float64,
    )
    right = np.array(
        [math.sin(ang) * HOLE_SURFACE, MOUTH_Y, math.cos(ang) * HOLE_SURFACE],
        dtype=np.float64,
    )
    return (left, left_axis), (right, right_axis)


def sd_finite_cylinder(
    p: np.ndarray,
    center: np.ndarray,
    axis: np.ndarray,
    radius: float,
    half_len: float,
) -> np.ndarray:
    rel = p - center
    axial = np.sum(rel * axis, axis=-1)
    radial = length(rel - axis * axial[..., None])
    d_rad = radial - radius
    d_ax = np.abs(axial) - half_len
    outside = np.sqrt(np.maximum(d_rad, 0.0) ** 2 + np.maximum(d_ax, 0.0) ** 2)
    inside = np.minimum(np.maximum(d_rad, d_ax), 0.0)
    return outside + inside


def sd_wrap_slit(p: np.ndarray) -> np.ndarray:
    """Deep wrap-around mouth slot. Smooth everywhere; ends overlap the side holes."""
    x = p[..., 0]
    y = p[..., 1]
    z = p[..., 2]
    radial = np.sqrt(x * x + z * z)
    ang = np.arctan2(x, z)
    qy = (y - MOUTH_Y) / SLIT_HALF
    qr = (radial - SLIT_MID) / SLIT_DEPTH
    section = (np.sqrt(qy * qy + qr * qr) - 1.0) * min(SLIT_HALF, SLIT_DEPTH)
    ang_out = (np.abs(ang) - SLIT_ARC) * np.maximum(radial, 0.36)
    slit = op_smooth_intersect(section, ang_out, 0.028)
    slit = op_smooth_intersect(slit, 0.03 - z, 0.050)
    return slit


def sd_resonance_holes(p: np.ndarray) -> np.ndarray:
    (left, left_axis), (right, right_axis) = hole_frames()
    hole_l = sd_finite_cylinder(p, left, left_axis, HOLE_RADIUS, HOLE_HALF)
    hole_r = sd_finite_cylinder(p, right, right_axis, HOLE_RADIUS, HOLE_HALF)
    return op_smooth_union(hole_l, hole_r, 0.02)


def sd_mouth(p: np.ndarray) -> np.ndarray:
    """One continuous opening: wrap slit smoothly joined to both circular holes."""
    return op_smooth_union(sd_wrap_slit(p), sd_resonance_holes(p), 0.042)


def carved_sdf(p: np.ndarray) -> np.ndarray:
    body = sd_body(p)
    carved = op_smooth_subtract(body, sd_inner_cavity(p), 0.014)
    carved = op_smooth_subtract(carved, sd_mouth(p), 0.022)
    return carved


def assert_wall_thickness() -> None:
    """Require a solid shell outside the intentional mouth openings."""
    ys = np.linspace(-0.48, 0.50, 17)
    angs = np.linspace(0.0, 2.0 * math.pi, 36, endpoint=False)
    radii = np.linspace(1.30, 0.10, 90)
    min_thickness = 1e9
    checked = 0
    for y in ys:
        for ang in angs:
            direction = np.array([math.sin(ang), 0.0, math.cos(ang)], dtype=np.float64)
            pts = np.stack(
                [direction[0] * radii, np.full_like(radii, y), direction[2] * radii],
                axis=-1,
            )
            carved = carved_sdf(pts)
            body = sd_body(pts)
            mouth = sd_mouth(pts)
            outer_idx = None
            for i in range(1, len(radii)):
                if carved[i - 1] > 0.0 and carved[i] <= 0.0:
                    outer_idx = i
                    break
            if outer_idx is None:
                continue
            if mouth[outer_idx] < 0.03:
                continue
            if body[outer_idx] > 0.02:
                continue
            inner_idx = None
            for i in range(outer_idx + 1, len(radii)):
                if carved[i] > 0.0:
                    inner_idx = i
                    break
            if inner_idx is None:
                continue
            thickness = float(radii[outer_idx] - radii[inner_idx])
            min_thickness = min(min_thickness, thickness)
            checked += 1
    print(f"Wall samples {checked}, min thickness {min_thickness:.3f}")
    if checked < 40 or min_thickness < MIN_WALL:
        raise SystemExit(
            f"Shell wall thickness {min_thickness:.3f} is below the {MIN_WALL:.2f} minimum"
        )


def sample_volume() -> tuple[np.ndarray, np.ndarray]:
    axis = np.linspace(-BOUNDS, BOUNDS, GRID, dtype=np.float32)
    spacing = float(axis[1] - axis[0])
    x, y, z = np.meshgrid(axis, axis, axis, indexing="ij")
    pts = np.stack([x, y, z], axis=-1)
    volume = carved_sdf(pts).astype(np.float32)
    return volume, np.array([spacing, spacing, spacing], dtype=np.float32)


def taubin_smooth(verts: np.ndarray, faces: np.ndarray, iterations: int = 2) -> np.ndarray:
    edges = np.concatenate(
        [faces[:, [0, 1]], faces[:, [1, 2]], faces[:, [2, 0]]],
        axis=0,
    )
    edges = np.sort(edges, axis=1)
    edges = np.unique(edges, axis=0)
    i, j = edges[:, 0], edges[:, 1]
    deg = np.zeros(len(verts), dtype=np.float64)
    np.add.at(deg, i, 1.0)
    np.add.at(deg, j, 1.0)
    deg = np.maximum(deg, 1.0)[:, None]
    out = verts.astype(np.float64)
    lam, mu = 0.42, -0.44
    for _ in range(iterations):
        for coeff in (lam, mu):
            acc = np.zeros_like(out)
            np.add.at(acc, i, out[j])
            np.add.at(acc, j, out[i])
            out = out + coeff * (acc / deg - out)
    return out.astype(np.float32)


def face_normals(verts: np.ndarray, faces: np.ndarray) -> np.ndarray:
    a = verts[faces[:, 0]]
    b = verts[faces[:, 1]]
    c = verts[faces[:, 2]]
    n = np.cross(b - a, c - a)
    lens = np.linalg.norm(n, axis=1, keepdims=True)
    return n / np.maximum(lens, 1e-10)


def vertex_normals(verts: np.ndarray, faces: np.ndarray) -> np.ndarray:
    fn = face_normals(verts, faces)
    a = verts[faces[:, 0]]
    b = verts[faces[:, 1]]
    c = verts[faces[:, 2]]
    areas = 0.5 * np.linalg.norm(np.cross(b - a, c - a), axis=1, keepdims=True)
    weighted = fn * areas
    normals = np.zeros_like(verts)
    np.add.at(normals, faces[:, 0], weighted)
    np.add.at(normals, faces[:, 1], weighted)
    np.add.at(normals, faces[:, 2], weighted)
    lens = np.linalg.norm(normals, axis=1, keepdims=True)
    return (normals / np.maximum(lens, 1e-10)).astype(np.float32)


def spherical_uvs(verts: np.ndarray) -> np.ndarray:
    x, y, z = verts[:, 0], verts[:, 1], verts[:, 2]
    u = np.arctan2(x, z) / (2.0 * math.pi) + 0.5
    r = np.linalg.norm(verts, axis=1)
    v = np.arcsin(np.clip(y / np.maximum(r, 1e-6), -1.0, 1.0)) / math.pi + 0.5
    return np.stack([u, v], axis=1).astype(np.float32)


def classify_faces(verts: np.ndarray, faces: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    centroids = verts[faces].mean(axis=1)
    recessed = sd_body(centroids) < -0.016
    interior = (sd_inner_cavity(centroids) < 0.022) | (recessed & (sd_mouth(centroids) < 0.014))
    return faces[~interior], faces[interior]


def assert_closed_mesh(verts: np.ndarray, faces: np.ndarray, label: str) -> None:
    edges = np.concatenate(
        [faces[:, [0, 1]], faces[:, [1, 2]], faces[:, [2, 0]]],
        axis=0,
    )
    edges = np.sort(edges, axis=1)
    keys = edges[:, 0].astype(np.int64) * (len(verts) + 1) + edges[:, 1]
    _, counts = np.unique(keys, return_counts=True)
    boundary = int(np.sum(counts == 1))
    nonmanifold = int(np.sum(counts > 2))
    print(f"{label} mesh boundary edges {boundary}, nonmanifold {nonmanifold}")
    if boundary or nonmanifold:
        raise SystemExit(f"{label} mesh is not watertight")


def compact_mesh(verts: np.ndarray, faces: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    used = np.unique(faces.reshape(-1))
    remap = np.full(len(verts), -1, dtype=np.int32)
    remap[used] = np.arange(len(used), dtype=np.int32)
    return verts[used], remap[faces]


def simplify_mesh(
    verts: np.ndarray,
    faces: np.ndarray,
    target_faces: int,
) -> tuple[np.ndarray, np.ndarray]:
    if len(faces) <= target_faces:
        return verts, faces
    simple_verts, simple_faces = fast_simplification.simplify(
        verts.astype(np.float32),
        faces.astype(np.int32),
        target_count=target_faces,
        agg=2.4,
        preserve_border=False,
    )
    return simple_verts.astype(np.float32), simple_faces.astype(np.int32)


def weld_mesh(
    verts: np.ndarray,
    faces: np.ndarray,
    decimals: int = 5,
) -> tuple[np.ndarray, np.ndarray]:
    keys = np.round(verts.astype(np.float64), decimals)
    _, unique_idx, inverse = np.unique(keys, axis=0, return_index=True, return_inverse=True)
    welded = verts[unique_idx]
    remapped = inverse[faces]
    valid = (
        (remapped[:, 0] != remapped[:, 1])
        & (remapped[:, 1] != remapped[:, 2])
        & (remapped[:, 0] != remapped[:, 2])
    )
    return welded.astype(np.float32), remapped[valid].astype(np.int32)


def pad4(data: bytes, pad_byte: bytes) -> bytes:
    pad = (4 - (len(data) % 4)) % 4
    return data + pad_byte * pad


def accessor_minmax(arr: np.ndarray) -> tuple[list[float], list[float]]:
    return arr.min(axis=0).astype(float).tolist(), arr.max(axis=0).astype(float).tolist()


def write_glb(path: Path, meshes: list[dict]) -> None:
    bin_parts: list[bytes] = []
    buffer_views: list[dict] = []
    accessors: list[dict] = []
    gltf_meshes: list[dict] = []
    nodes: list[dict] = []
    offset = 0

    def add_view(data: bytes, target: int) -> int:
        nonlocal offset
        padded = pad4(data, b"\x00")
        buffer_views.append(
            {
                "buffer": 0,
                "byteOffset": offset,
                "byteLength": len(data),
                "target": target,
            }
        )
        bin_parts.append(padded)
        offset += len(padded)
        return len(buffer_views) - 1

    def add_accessor(
        view: int,
        component: int,
        count: int,
        type_name: str,
        arr: np.ndarray | None = None,
    ) -> int:
        acc: dict = {
            "bufferView": view,
            "componentType": component,
            "count": count,
            "type": type_name,
        }
        if arr is not None and type_name == "VEC3":
            mn, mx = accessor_minmax(arr)
            acc["min"] = mn
            acc["max"] = mx
        accessors.append(acc)
        return len(accessors) - 1

    for mesh in meshes:
        positions = mesh["positions"].astype(np.float32)
        normals = mesh["normals"].astype(np.float32)
        uvs = mesh["uvs"].astype(np.float32)
        indices = mesh["indices"].astype(np.uint32)
        if positions.shape[0] > 65535:
            index_bytes = indices.tobytes()
            index_comp = 5125
        else:
            index_bytes = indices.astype(np.uint16).tobytes()
            index_comp = 5123

        pos_view = add_view(positions.tobytes(), 34962)
        nrm_view = add_view(normals.tobytes(), 34962)
        uv_view = add_view(uvs.tobytes(), 34962)
        idx_view = add_view(index_bytes, 34963)

        pos_acc = add_accessor(pos_view, 5126, len(positions), "VEC3", positions)
        nrm_acc = add_accessor(nrm_view, 5126, len(normals), "VEC3")
        uv_acc = add_accessor(uv_view, 5126, len(uvs), "VEC2")
        idx_acc = add_accessor(idx_view, index_comp, int(indices.size), "SCALAR")

        gltf_meshes.append(
            {
                "name": mesh["name"],
                "primitives": [
                    {
                        "attributes": {
                            "POSITION": pos_acc,
                            "NORMAL": nrm_acc,
                            "TEXCOORD_0": uv_acc,
                        },
                        "indices": idx_acc,
                        "mode": 4,
                    }
                ],
            }
        )
        nodes.append({"name": mesh["name"], "mesh": len(gltf_meshes) - 1})

    blob = b"".join(bin_parts)
    gltf = {
        "asset": {"version": "2.0", "generator": "muyu-procedural-sdf"},
        "scene": 0,
        "scenes": [{"name": "Muyu", "nodes": list(range(len(nodes)))}],
        "nodes": nodes,
        "meshes": gltf_meshes,
        "accessors": accessors,
        "bufferViews": buffer_views,
        "buffers": [{"byteLength": len(blob)}],
    }
    json_bytes = pad4(json.dumps(gltf, separators=(",", ":")).encode("utf-8"), b" ")
    total = 12 + 8 + len(json_bytes) + 8 + len(blob)
    header = struct.pack("<4sII", b"glTF", 2, total)
    json_chunk = struct.pack("<I4s", len(json_bytes), b"JSON") + json_bytes
    bin_chunk = struct.pack("<I4s", len(blob), b"BIN\x00") + blob
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(header + json_chunk + bin_chunk)


def main() -> None:
    print(f"Sampling SDF grid {GRID}^3 ...")
    assert_wall_thickness()
    volume, spacing = sample_volume()
    verts, faces, _normals, _values = marching_cubes(
        volume,
        level=0.0,
        spacing=tuple(spacing.tolist()),
        gradient_direction="ascent",
        allow_degenerate=False,
    )
    verts = verts.astype(np.float32) - BOUNDS
    faces = faces.astype(np.int32)
    faces = faces[:, ::-1]
    print(f"Extracted {len(verts)} verts, {len(faces)} faces")
    assert_closed_mesh(verts, faces, "raw")

    verts = taubin_smooth(verts, faces, iterations=1)
    verts, faces = simplify_mesh(verts, faces, FACE_TARGET)
    verts, faces = weld_mesh(verts, faces)
    print(f"Simplified to {len(verts)} verts, {len(faces)} faces")
    assert_closed_mesh(verts, faces, "simplified")

    mins = verts.min(axis=0)
    maxs = verts.max(axis=0)
    size = maxs - mins
    print(f"Bounds {mins} .. {maxs} size {size}")

    body_faces, cavity_faces = classify_faces(verts, faces)
    print(f"Body faces {len(body_faces)}, cavity faces {len(cavity_faces)}")

    meshes = []
    for name, part_faces in (("MuyuBody", body_faces), ("MuyuCavity", cavity_faces)):
        if len(part_faces) == 0:
            continue
        part_verts, part_idx = compact_mesh(verts, part_faces)
        normals = vertex_normals(part_verts, part_idx)
        uvs = spherical_uvs(part_verts)
        meshes.append(
            {
                "name": name,
                "positions": part_verts,
                "normals": normals,
                "uvs": uvs,
                "indices": part_idx.astype(np.uint32),
            }
        )
        print(f"{name}: {len(part_verts)} verts, {len(part_idx)} faces")

    write_glb(OUT_PATH, meshes)
    size_kb = OUT_PATH.stat().st_size / 1024
    print(f"Wrote {OUT_PATH} ({size_kb:.1f} KB)")
    if size_kb > SIZE_BUDGET_KB:
        raise SystemExit(f"GLB is {size_kb:.1f} KB, over the {SIZE_BUDGET_KB} KB budget")
    if not (15000 <= len(faces) <= 30000):
        raise SystemExit(f"Triangle count {len(faces)} is outside the 15k-30k range")


if __name__ == "__main__":
    main()
