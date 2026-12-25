#!/usr/bin/env python3
"""Generate a finely sculpted traditional wooden-fish (木鱼) GLB.

The mesh is extracted from a signed-distance field: a grounded plump body,
reclining twin-fish dorsal crest, wrap-around sound slit, circular resonance
holes, hollow cavity, and carved scale / cloud relief. Output:
public/models/muyu.glb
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

GRID = 248
BOUNDS = 1.48
FACE_TARGET = 50000
SIZE_BUDGET_KB = 1200
MIN_WALL = 0.20

# Authored object space: Y up, +Z striking face, +X right.
# Ratios ~ 1.22 width : 0.90 height : 1.16 front-to-back.
RX = 1.10
RY = 0.86
RZ = 1.045
FLOOR_Y = -0.70
MOUTH_Y = -0.175
SLIT_HALF = 0.050
SLIT_DEPTH = 0.30
SLIT_MID = 0.84
SLIT_ARC = math.radians(26.0)
HOLE_RADIUS = 0.096
HOLE_HALF = 0.28
HOLE_SURFACE = 1.030
INNER_RADII = np.array([0.70, 0.40, 0.62], dtype=np.float64)
INNER_OFFSET = np.array([0.0, -0.05, -0.03], dtype=np.float64)


def length(v: np.ndarray) -> np.ndarray:
    return np.sqrt(np.sum(v * v, axis=-1))


def sd_sphere(p: np.ndarray, r: float) -> np.ndarray:
    return length(p) - r


def sd_ellipsoid(p: np.ndarray, r: np.ndarray) -> np.ndarray:
    k0 = length(p / r)
    k1 = length(p / (r * r))
    return k0 * (k0 - 1.0) / np.maximum(k1, 1e-8)


def sd_capsule(p: np.ndarray, a: np.ndarray, b: np.ndarray, r: float) -> np.ndarray:
    pa = p - a
    ba = b - a
    h = np.clip(np.sum(pa * ba, axis=-1) / np.dot(ba, ba), 0.0, 1.0)
    return length(pa - ba * h[..., None]) - r


def op_union(a: np.ndarray, b: np.ndarray) -> np.ndarray:
    return np.minimum(a, b)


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


def sd_polyline(p: np.ndarray, points: list[np.ndarray], radii: list[float]) -> np.ndarray:
    dist = np.full(p.shape[:-1], 1e6, dtype=np.float64)
    for i in range(len(points) - 1):
        dist = np.minimum(dist, sd_capsule(p, points[i], points[i + 1], radii[i]))
    return dist


def sd_body(p: np.ndarray) -> np.ndarray:
    """Plump grounded body: wider than tall, full striking dome, tapered rear."""
    x = p[..., 0]
    y = p[..., 1]
    z = p[..., 2]

    rear = smoothstep(0.18, -0.98, z)
    front = smoothstep(-0.05, 0.72, z)
    taper_x = 1.0 - 0.09 * rear
    taper_y = 1.0 - 0.05 * rear
    # Slightly fuller striking dome on the upper front.
    dome = 1.0 + 0.035 * front * smoothstep(-0.08, 0.42, y)

    qx = x / taper_x
    qy = (y + 0.02) / (taper_y * dome)
    qz = z * (1.0 - 0.03 * front)
    body = sd_ellipsoid(np.stack([qx, qy, qz], axis=-1), np.array([RX, RY, RZ]))

    floor = FLOOR_Y - y
    body = op_smooth_intersect(body, floor, 0.085)
    return body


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
    # Elliptical section: thin vertically, deep enough to open into the cavity.
    qy = (y - MOUTH_Y) / SLIT_HALF
    qr = (radial - SLIT_MID) / SLIT_DEPTH
    section = (np.sqrt(qy * qy + qr * qr) - 1.0) * min(SLIT_HALF, SLIT_DEPTH)
    # Arc-length falloff, blended so the slit runs into both resonance holes.
    ang_out = (np.abs(ang) - SLIT_ARC) * np.maximum(radial, 0.40)
    slit = op_smooth_intersect(section, ang_out, 0.030)
    # Front half only; smooth clip so the back shell stays closed.
    slit = op_smooth_intersect(slit, 0.04 - z, 0.055)
    return slit


def sd_resonance_holes(p: np.ndarray) -> np.ndarray:
    (left, left_axis), (right, right_axis) = hole_frames()
    hole_l = sd_finite_cylinder(p, left, left_axis, HOLE_RADIUS, HOLE_HALF)
    hole_r = sd_finite_cylinder(p, right, right_axis, HOLE_RADIUS, HOLE_HALF)
    return op_smooth_union(hole_l, hole_r, 0.02)


def sd_mouth(p: np.ndarray) -> np.ndarray:
    """One continuous opening: wrap slit smoothly joined to both circular holes."""
    return op_smooth_union(sd_wrap_slit(p), sd_resonance_holes(p), 0.045)


def sd_crest(p: np.ndarray) -> np.ndarray:
    """Chunky reclining twin-fish tails meeting a central pearl on the spine."""
    pearl = sd_sphere(p - np.array([0.0, 0.90, -0.14]), 0.100)

    left_pts = [
        np.array([-0.66, 0.40, 0.02]),
        np.array([-0.58, 0.60, -0.12]),
        np.array([-0.40, 0.76, -0.24]),
        np.array([-0.20, 0.86, -0.20]),
        np.array([-0.08, 0.90, -0.14]),
    ]
    right_pts = [np.array([-pt[0], pt[1], pt[2]]) for pt in left_pts]
    left_r = [0.118, 0.112, 0.102, 0.090, 0.080]
    right_r = left_r

    left_tail = sd_polyline(p, left_pts, left_r)
    right_tail = sd_polyline(p, right_pts, right_r)

    # Low dorsal ridge blending the crest into the upper-rear body.
    ridge = sd_capsule(
        p,
        np.array([0.0, 0.78, 0.16]),
        np.array([0.0, 0.82, -0.38]),
        0.070,
    )
    crest = op_smooth_union(left_tail, right_tail, 0.018)
    crest = op_smooth_union(crest, pearl, 0.016)
    crest = op_smooth_union(crest, ridge, 0.035)
    return crest


def sd_under_slot(p: np.ndarray) -> np.ndarray:
    """Subtle carved under-slot beneath the pearl; never a thin vertical handle."""
    slot = sd_capsule(
        p,
        np.array([-0.11, 0.74, -0.14]),
        np.array([0.11, 0.74, -0.14]),
        0.030,
    )
    return slot


def flank_mask(p: np.ndarray) -> np.ndarray:
    """Smooth mid-to-rear flank weight. Front striking dome stays clear."""
    x = p[..., 0]
    y = p[..., 1]
    z = p[..., 2]
    flank = smoothstep(0.32, 0.60, np.abs(x))
    rear = smoothstep(0.24, -0.16, z)
    region = 1.0 - (1.0 - flank) * (1.0 - rear * 0.88)
    vert = smoothstep(-0.54, -0.34, y) * (1.0 - smoothstep(0.28, 0.50, y))
    dome = smoothstep(0.04, 0.40, z) * smoothstep(-0.04, 0.22, y)
    mouth_clear = smoothstep(0.11, 0.22, np.abs(y - MOUTH_Y))
    hole_clear = smoothstep(-0.02, 0.10, sd_resonance_holes(p))
    return region * vert * (1.0 - dome) * mouth_clear * hole_clear


def scale_relief(p: np.ndarray) -> np.ndarray:
    """Gentle outward fish-scale lobes. Continuous sine field, never a cut."""
    x = p[..., 0]
    y = p[..., 1]
    z = p[..., 2]
    mask = flank_mask(p)
    # Staggered overlapping lobes without floor/mod discontinuities.
    stagger = np.sin(y * 9.2)
    lobe_x = 0.5 + 0.5 * np.sin(x * 14.5 + 1.15 * stagger)
    lobe_z = 0.5 + 0.5 * np.sin(z * 13.0 - 0.85 * stagger + y * 2.4)
    lobe_y = 0.5 + 0.5 * np.cos(y * 16.0 + 0.55 * np.sin(x * 3.0))
    lobe = lobe_x * (0.62 + 0.38 * lobe_z) * (0.70 + 0.30 * lobe_y)
    lobe = lobe * lobe * (3.0 - 2.0 * lobe)
    # Negative SDF offset raises the surface. Keep the lobes shallow and outward
    # so the flank stays solid; 0.022 reads as carved scales without thinning the wall.
    return -0.022 * lobe * mask


def cloud_relief(p: np.ndarray) -> np.ndarray:
    """Soft outward cloud-scroll lobes on the lower flanks."""
    x = p[..., 0]
    y = p[..., 1]
    z = p[..., 2]
    lower = smoothstep(-0.06, -0.26, y) * (1.0 - smoothstep(-0.56, -0.66, y))
    side = smoothstep(0.16, 0.46, np.abs(x) + 0.12 * smoothstep(0.10, -0.20, z))
    mask = lower * side * smoothstep(0.12, 0.22, np.abs(y - MOUTH_Y))

    scrolls = np.zeros(p.shape[:-1], dtype=np.float64)
    centers = (
        (-0.72, -0.40, 0.18),
        (0.72, -0.40, 0.18),
        (-0.55, -0.46, -0.42),
        (0.55, -0.46, -0.42),
        (0.0, -0.50, -0.62),
    )
    for cx, cy, cz in centers:
        dx = x - cx
        dy = y - cy
        dz = z - cz
        rr = np.sqrt(dx * dx + dz * dz * 0.85 + dy * dy * 0.55)
        # atan2 is continuous on each scroll disk; blend with a smooth radial band.
        an = np.arctan2(dy, dx)
        spiral = 0.5 + 0.5 * np.sin(an * 2.0 + rr * 18.0)
        band = np.exp(-((rr - 0.16) ** 2) / 0.012)
        scrolls = np.maximum(scrolls, spiral * band)

    return -0.012 * scrolls * mask


def slit_border_ridge(p: np.ndarray) -> np.ndarray:
    """Raised lips framing the wrap-around mouth, faded smoothly at the holes."""
    x = p[..., 0]
    y = p[..., 1]
    z = p[..., 2]
    radial = np.sqrt(x * x + z * z)
    ang = np.arctan2(x, z)
    on_arc = 1.0 - smoothstep(SLIT_ARC - 0.02, SLIT_ARC + 0.12, np.abs(ang))
    near_shell = smoothstep(0.74, 0.92, radial)
    lip = np.exp(-((np.abs(y - MOUTH_Y) - 0.080) ** 2) / 0.0018)
    frontish = smoothstep(-0.08, 0.16, z)
    hole_clear = smoothstep(-0.01, 0.08, sd_resonance_holes(p))
    return -0.012 * lip * on_arc * near_shell * frontish * hole_clear


def crest_border_ridge(p: np.ndarray) -> np.ndarray:
    crest = sd_crest(p)
    band = np.exp(-(crest * crest) / 0.0045)
    return -0.006 * band * smoothstep(0.50, 0.66, p[..., 1])


def relief(p: np.ndarray) -> np.ndarray:
    return scale_relief(p) + cloud_relief(p) + slit_border_ridge(p) + crest_border_ridge(p)


def body_sdf(p: np.ndarray) -> np.ndarray:
    body = sd_body(p) + relief(p)
    return op_smooth_union(body, sd_crest(p), 0.055)


def sd_carve(p: np.ndarray) -> np.ndarray:
    cavity = sd_inner_cavity(p)
    mouth = sd_mouth(p)
    under = sd_under_slot(p)
    carved = op_smooth_union(cavity, mouth, 0.028)
    carved = op_smooth_union(carved, under, 0.018)
    return carved


def carved_sdf(p: np.ndarray) -> np.ndarray:
    body = body_sdf(p)
    # Beveled mouth; cavity stays a clean hollow inset from the shell.
    carved = op_smooth_subtract(body, sd_inner_cavity(p), 0.014)
    carved = op_smooth_subtract(carved, sd_mouth(p), 0.024)
    carved = op_smooth_subtract(carved, sd_under_slot(p), 0.010)
    return carved


def assert_wall_thickness() -> None:
    """Require solid shell outside the intentional mouth and under-slot openings."""
    ys = np.linspace(-0.52, 0.52, 17)
    angs = np.linspace(0.0, 2.0 * math.pi, 36, endpoint=False)
    radii = np.linspace(1.42, 0.12, 90)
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
            body = body_sdf(pts)
            mouth = sd_mouth(pts)
            under = sd_under_slot(pts)
            outer_idx = None
            for i in range(1, len(radii)):
                if carved[i - 1] > 0.0 and carved[i] <= 0.0:
                    outer_idx = i
                    break
            if outer_idx is None:
                continue
            if mouth[outer_idx] < 0.03 or under[outer_idx] < 0.03:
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


def crease_split(
    verts: np.ndarray,
    faces: np.ndarray,
    crease_deg: float = 42.0,
) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Split vertices across sharp carved edges so lips stay crisp and the dome stays smooth."""
    fn = face_normals(verts, faces)
    thresh = math.cos(math.radians(crease_deg))
    vert_faces: list[list[int]] = [[] for _ in range(len(verts))]
    for fi, (a, b, c) in enumerate(faces):
        vert_faces[a].append(fi)
        vert_faces[b].append(fi)
        vert_faces[c].append(fi)

    new_verts: list[np.ndarray] = []
    new_norms: list[np.ndarray] = []
    remap = np.full((len(faces), 3), -1, dtype=np.int32)

    for vi, adj in enumerate(vert_faces):
        if not adj:
            continue
        clusters: list[list[int]] = []
        for fi in adj:
            placed = False
            for cluster in clusters:
                if float(np.dot(fn[fi], fn[cluster[0]])) >= thresh:
                    cluster.append(fi)
                    placed = True
                    break
            if not placed:
                clusters.append([fi])
        for cluster in clusters:
            n = fn[cluster].mean(axis=0)
            ln = np.linalg.norm(n)
            n = n / max(ln, 1e-10)
            new_index = len(new_verts)
            new_verts.append(verts[vi])
            new_norms.append(n)
            for fi in cluster:
                for k in range(3):
                    if faces[fi, k] == vi:
                        remap[fi, k] = new_index

    return (
        np.asarray(new_verts, dtype=np.float32),
        remap,
        np.asarray(new_norms, dtype=np.float32),
    )


def spherical_uvs(verts: np.ndarray) -> np.ndarray:
    x, y, z = verts[:, 0], verts[:, 1], verts[:, 2]
    u = np.arctan2(x, z) / (2.0 * math.pi) + 0.5
    r = np.linalg.norm(verts, axis=1)
    v = np.arcsin(np.clip(y / np.maximum(r, 1e-6), -1.0, 1.0)) / math.pi + 0.5
    return np.stack([u, v], axis=1).astype(np.float32)


def classify_faces(verts: np.ndarray, faces: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    centroids = verts[faces].mean(axis=1)
    # Mouth-wall centroids sit on the cutter surface, so mark recessed faces
    # inside the shell as cavity while leaving the outer lips on the body.
    recessed = sd_body(centroids) < -0.018
    interior = (sd_inner_cavity(centroids) < 0.025) | (recessed & (sd_mouth(centroids) < 0.016))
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
    preserve_border: bool = False,
) -> tuple[np.ndarray, np.ndarray]:
    if len(faces) <= target_faces:
        return verts, faces
    target_faces = max(int(target_faces), 4)
    if target_faces >= len(faces):
        return verts, faces
    simple_verts, simple_faces = fast_simplification.simplify(
        verts.astype(np.float32),
        faces.astype(np.int32),
        target_count=target_faces,
        agg=2.4,
        preserve_border=preserve_border,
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
    # Simplify the closed shell as one mesh. Splitting regions first opens cracks.
    verts, faces = simplify_mesh(verts, faces, FACE_TARGET, preserve_border=False)
    verts, faces = weld_mesh(verts, faces)
    print(f"Simplified to {len(verts)} verts, {len(faces)} faces")
    assert_closed_mesh(verts, faces, "simplified")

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
        mins = part_verts.min(axis=0)
        maxs = part_verts.max(axis=0)
        print(
            f"{name}: {len(part_verts)} verts, {len(part_idx)} faces, "
            f"bbox {mins} .. {maxs}"
        )

    write_glb(OUT_PATH, meshes)
    size_kb = OUT_PATH.stat().st_size / 1024
    print(f"Wrote {OUT_PATH} ({size_kb:.1f} KB)")
    if size_kb < 500:
        print("Warning: GLB is under 500 KB; carved detail may be too light")
    if size_kb > SIZE_BUDGET_KB:
        raise SystemExit(f"GLB is {size_kb:.1f} KB, over the {SIZE_BUDGET_KB} KB budget")


if __name__ == "__main__":
    main()
