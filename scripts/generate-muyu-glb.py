#!/usr/bin/env python3
"""Generate a lightweight carved wooden-fish (木鱼) GLB.

The mesh is extracted from a signed-distance field so the body, arched
handle, sound slit, resonance holes, and hollow cavity stay closed and
smooth. Output: public/models/muyu.glb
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

GRID = 136
BOUNDS = 1.38
FACE_TARGET = 30000


def length(v: np.ndarray) -> np.ndarray:
    return np.sqrt(np.sum(v * v, axis=-1))


def sd_sphere(p: np.ndarray, r: float) -> np.ndarray:
    return length(p) - r


def sd_ellipsoid(p: np.ndarray, r: np.ndarray) -> np.ndarray:
    k0 = length(p / r)
    k1 = length(p / (r * r))
    return k0 * (k0 - 1.0) / np.maximum(k1, 1e-8)


def sd_torus(p: np.ndarray, major: float, minor: float) -> np.ndarray:
    q = np.stack([np.sqrt(p[..., 0] ** 2 + p[..., 1] ** 2) - major, p[..., 2]], axis=-1)
    return length(q) - minor


def sd_capsule(p: np.ndarray, a: np.ndarray, b: np.ndarray, r: float) -> np.ndarray:
    pa = p - a
    ba = b - a
    h = np.clip(np.sum(pa * ba, axis=-1) / np.dot(ba, ba), 0.0, 1.0)
    return length(pa - ba * h[..., None]) - r


def sd_round_box(p: np.ndarray, b: np.ndarray, r: float) -> np.ndarray:
    q = np.abs(p) - b
    return length(np.maximum(q, 0.0)) + np.minimum(np.max(q, axis=-1), 0.0) - r


def sd_cylinder_z(p: np.ndarray, r: float, half_h: float) -> np.ndarray:
    d = np.stack([np.sqrt(p[..., 0] ** 2 + p[..., 1] ** 2) - r, np.abs(p[..., 2]) - half_h], axis=-1)
    return np.minimum(np.max(d, axis=-1), 0.0) + length(np.maximum(d, 0.0))


def op_union(a: np.ndarray, b: np.ndarray) -> np.ndarray:
    return np.minimum(a, b)


def op_subtract(a: np.ndarray, b: np.ndarray) -> np.ndarray:
    return np.maximum(a, -b)


def op_smooth_union(a: np.ndarray, b: np.ndarray, k: float) -> np.ndarray:
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0.0, 1.0)
    return b * (1.0 - h) + a * h - k * h * (1.0 - h)


def op_smooth_subtract(a: np.ndarray, b: np.ndarray, k: float) -> np.ndarray:
    h = np.clip(0.5 - 0.5 * (a + b) / k, 0.0, 1.0)
    return a * (1.0 - h) + (-b) * h + k * h * (1.0 - h)


def smoothstep(edge0: float, edge1: float, x: np.ndarray) -> np.ndarray:
    t = np.clip((x - edge0) / (edge1 - edge0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def sd_body(p: np.ndarray) -> np.ndarray:
    """Approved cel-prototype body: plump ellipsoid, slightly fuller on top."""
    y = p[..., 1]
    yy = np.where(y < 0.0, y * 0.97, y * 1.02)
    q = np.stack([p[..., 0], yy + 0.02, p[..., 2]], axis=-1)
    return sd_ellipsoid(q, np.array([1.0, 0.84, 0.93]))


def sd_mouth_2d(x: np.ndarray, y: np.ndarray) -> np.ndarray:
    hx = 0.4
    radius = 0.072
    mouth_y = -0.17
    qx = np.maximum(np.abs(x) - hx, 0.0)
    slot = np.hypot(qx, y - mouth_y) - radius
    hole_l = np.hypot(x + 0.47, y - mouth_y) - 0.135
    hole_r = np.hypot(x - 0.47, y - mouth_y) - 0.135
    return op_smooth_union(op_smooth_union(slot, hole_l, 0.05), hole_r, 0.05)


def sd_cavity(p: np.ndarray) -> np.ndarray:
    """Front sound slit and resonance holes, carved into the shell."""
    mouth = sd_mouth_2d(p[..., 0], p[..., 1])
    depth = 0.1 - p[..., 2]
    outside = np.hypot(np.maximum(mouth, 0.0), np.maximum(depth, 0.0))
    inside = np.minimum(np.maximum(mouth, depth), 0.0)
    return outside + inside


def sd_handle(p: np.ndarray) -> np.ndarray:
    cy = 0.6
    cz = -0.04
    rad = np.hypot((p[..., 1] - cy) * 0.92, p[..., 2] - cz)
    dist = np.hypot(rad - 0.5, p[..., 0]) - 0.088
    return np.maximum(dist, cy - 0.1 - p[..., 1])


def relief(p: np.ndarray) -> np.ndarray:
    side = smoothstep(0.55, 0.86, np.abs(p[..., 0]))
    vert = smoothstep(-0.66, -0.42, p[..., 1]) * (1.0 - smoothstep(0.3, 0.58, p[..., 1]))
    rr = np.hypot(p[..., 2] * 0.95, p[..., 1] - 0.62)
    groove = np.power(0.5 + 0.5 * np.sin(rr * 30.0), 4.0)
    front_fade = 1.0 - smoothstep(0.45, 0.8, p[..., 2]) * smoothstep(-0.05, -0.3, p[..., 1])
    return -0.006 * groove * side * vert * front_fade


def body_sdf(p: np.ndarray) -> np.ndarray:
    """Outer wooden fish in the approved cel object space, without the mouth carve."""
    body = sd_body(p) + relief(p)
    return op_smooth_union(body, sd_handle(p), 0.06)


def carved_sdf(p: np.ndarray) -> np.ndarray:
    return np.maximum(body_sdf(p), -sd_cavity(p))


def sample_volume() -> tuple[np.ndarray, np.ndarray]:
    axis = np.linspace(-BOUNDS, BOUNDS, GRID, dtype=np.float32)
    spacing = float(axis[1] - axis[0])
    x, y, z = np.meshgrid(axis, axis, axis, indexing="ij")
    pts = np.stack([x, y, z], axis=-1)
    volume = carved_sdf(pts).astype(np.float32)
    return volume, np.array([spacing, spacing, spacing], dtype=np.float32)


def build_adjacency(n_verts: int, faces: np.ndarray) -> list[np.ndarray]:
    neighbors: list[set[int]] = [set() for _ in range(n_verts)]
    for a, b, c in faces:
        neighbors[a].update((b, c))
        neighbors[b].update((a, c))
        neighbors[c].update((a, b))
    return [np.fromiter(n, dtype=np.int32) for n in neighbors]


def taubin_smooth(verts: np.ndarray, faces: np.ndarray, iterations: int = 10) -> np.ndarray:
    adj = build_adjacency(len(verts), faces)
    out = verts.copy()
    lam, mu = 0.48, -0.50
    for _ in range(iterations):
        for coeff in (lam, mu):
            nxt = out.copy()
            for i, nbrs in enumerate(adj):
                if len(nbrs) == 0:
                    continue
                nxt[i] = out[i] + coeff * (out[nbrs].mean(axis=0) - out[i])
            out = nxt
    return out


def face_normals(verts: np.ndarray, faces: np.ndarray) -> np.ndarray:
    a = verts[faces[:, 0]]
    b = verts[faces[:, 1]]
    c = verts[faces[:, 2]]
    n = np.cross(b - a, c - a)
    lens = np.linalg.norm(n, axis=1, keepdims=True)
    return n / np.maximum(lens, 1e-10)


def vertex_normals(verts: np.ndarray, faces: np.ndarray) -> np.ndarray:
    fn = face_normals(verts, faces)
    # Area-weighted accumulation.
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
    return normals / np.maximum(lens, 1e-10)


def spherical_uvs(verts: np.ndarray) -> np.ndarray:
    x, y, z = verts[:, 0], verts[:, 1], verts[:, 2]
    u = np.arctan2(x, z) / (2.0 * math.pi) + 0.5
    r = np.linalg.norm(verts, axis=1)
    v = np.arcsin(np.clip(y / np.maximum(r, 1e-6), -1.0, 1.0)) / math.pi + 0.5
    return np.stack([u, v], axis=1).astype(np.float32)


def classify_faces(verts: np.ndarray, faces: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    centroids = verts[faces].mean(axis=1)
    # Faces on the carved mouth walls sit inside the slit volume.
    interior = sd_cavity(centroids) < 0.002
    return faces[~interior], faces[interior]


def compact_mesh(verts: np.ndarray, faces: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    used = np.unique(faces.reshape(-1))
    remap = np.full(len(verts), -1, dtype=np.int32)
    remap[used] = np.arange(len(used), dtype=np.int32)
    return verts[used], remap[faces]


def simplify_mesh(
    verts: np.ndarray,
    faces: np.ndarray,
    target_faces: int,
    preserve_border: bool = False,
) -> tuple[np.ndarray, np.ndarray]:
    if len(faces) <= target_faces:
        return verts, faces
    simple_verts, simple_faces = fast_simplification.simplify(
        verts.astype(np.float32),
        faces.astype(np.int32),
        target_count=target_faces,
        agg=3.0,
        preserve_border=preserve_border,
    )
    return simple_verts.astype(np.float32), simple_faces.astype(np.int32)


def preserve_mouth_detail(
    verts: np.ndarray,
    faces: np.ndarray,
    target_faces: int,
) -> tuple[np.ndarray, np.ndarray]:
    """Keep the carved slit dense, and simplify only the smoother outer shell."""
    centroids = verts[faces].mean(axis=1)
    mouth = sd_mouth_2d(centroids[:, 0], centroids[:, 1])
    detail = (mouth < 0.16) & (centroids[:, 2] > -0.02)
    detail_faces = faces[detail]
    rest_faces = faces[~detail]
    print(f"Mouth detail faces {len(detail_faces)}, shell faces {len(rest_faces)}")

    rest_budget = max(target_faces - len(detail_faces), 4000)
    rest_verts, rest_faces = compact_mesh(verts, rest_faces)
    rest_verts, rest_faces = simplify_mesh(
        rest_verts,
        rest_faces,
        rest_budget,
        preserve_border=True,
    )

    detail_verts, detail_faces = compact_mesh(verts, detail_faces)
    offset = len(detail_verts)
    merged_verts = np.concatenate([detail_verts, rest_verts], axis=0)
    merged_faces = np.concatenate([detail_faces, rest_faces + offset], axis=0)
    return merged_verts, merged_faces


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

    def add_accessor(view: int, component: int, count: int, type_name: str, arr: np.ndarray | None = None) -> int:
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
        uvs = mesh["uvs"].astype(np.float32)
        indices = mesh["indices"].astype(np.uint32)
        if positions.shape[0] > 65535:
            index_bytes = indices.tobytes()
            index_comp = 5125
        else:
            index_bytes = indices.astype(np.uint16).tobytes()
            index_comp = 5123

        pos_view = add_view(positions.tobytes(), 34962)
        uv_view = add_view(uvs.tobytes(), 34962)
        idx_view = add_view(index_bytes, 34963)

        pos_acc = add_accessor(pos_view, 5126, len(positions), "VEC3", positions)
        uv_acc = add_accessor(uv_view, 5126, len(uvs), "VEC2")
        idx_acc = add_accessor(idx_view, index_comp, int(indices.size), "SCALAR")

        gltf_meshes.append(
            {
                "name": mesh["name"],
                "primitives": [
                    {
                        "attributes": {
                            "POSITION": pos_acc,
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
    volume, spacing = sample_volume()
    verts, faces, _normals, _values = marching_cubes(
        volume,
        level=0.0,
        spacing=tuple(spacing.tolist()),
        gradient_direction="ascent",
        allow_degenerate=False,
    )
    # marching_cubes returns coordinates in index*spacing; shift back to world.
    verts = verts.astype(np.float32) - BOUNDS
    faces = faces.astype(np.int32)
    # skimage winding is opposite glTF's counter-clockwise front faces for this SDF.
    faces = faces[:, ::-1]
    print(f"Extracted {len(verts)} verts, {len(faces)} faces")

    verts = taubin_smooth(verts, faces, iterations=6)
    verts, faces = preserve_mouth_detail(verts, faces, FACE_TARGET)
    print(f"Simplified to {len(verts)} verts, {len(faces)} faces")

    body_faces, cavity_faces = classify_faces(verts, faces)
    print(f"Body faces {len(body_faces)}, cavity faces {len(cavity_faces)}")

    # Keep vertices in the approved cel object space so shaders can use local positions.
    meshes = []
    for name, part_faces in (("MuyuBody", body_faces), ("MuyuCavity", cavity_faces)):
        if len(part_faces) == 0:
            continue
        part_verts, part_idx = compact_mesh(verts, part_faces)
        part_verts = part_verts.copy()
        uvs = spherical_uvs(part_verts)
        meshes.append(
            {
                "name": name,
                "positions": part_verts,
                "uvs": uvs,
                "indices": part_idx.astype(np.uint32),
            }
        )
        print(f"{name}: {len(part_verts)} verts, {len(part_idx)} faces")

    write_glb(OUT_PATH, meshes)
    size_kb = OUT_PATH.stat().st_size / 1024
    print(f"Wrote {OUT_PATH} ({size_kb:.1f} KB)")
    if size_kb > 500:
        raise SystemExit(f"GLB is {size_kb:.1f} KB, over the 500 KB budget")


if __name__ == "__main__":
    main()
