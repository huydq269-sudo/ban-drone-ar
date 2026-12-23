import * as THREE from 'three';

/**
 * Apply triplanar box UVs so extruded/beveled hard-surface parts receive
 * uniform, undistorted brushed metal, panel seam, and carbon-weave textures.
 */
export function applyBoxUV(geometry, scale = 2.0) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  if (!g.attributes.normal) g.computeVertexNormals();
  const pos = g.attributes.position;
  const nor = g.attributes.normal;
  const uvs = new Float32Array(pos.count * 2);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ax = Math.abs(nor.getX(i));
    const ay = Math.abs(nor.getY(i));
    const az = Math.abs(nor.getZ(i));

    let u, v;
    if (ax >= ay && ax >= az) {
      u = z * scale;
      v = y * scale;
    } else if (ay >= ax && ay >= az) {
      u = x * scale;
      v = z * scale;
    } else {
      u = x * scale;
      v = y * scale;
    }
    uvs[i * 2] = u;
    uvs[i * 2 + 1] = v;
  }

  g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  return g;
}

/**
 * Bake a local transform into a geometry (cloning first) and ensure non-indexed + box UVs.
 */
export function bakePart(geometry, opts = {}) {
  const {
    pos = null,
    rot = null,
    rotOrder = 'XYZ',
    scale = null,
    matrix = null,
    uvScale = null,
  } = opts;

  let g = geometry.index ? geometry.toNonIndexed() : geometry.clone();

  if (matrix) {
    g.applyMatrix4(matrix);
  } else if (pos || rot || scale) {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    if (rot) {
      q.setFromEuler(new THREE.Euler(rot[0] || 0, rot[1] || 0, rot[2] || 0, rotOrder));
    }
    const p = pos ? new THREE.Vector3(pos[0] || 0, pos[1] || 0, pos[2] || 0) : new THREE.Vector3();
    const s = scale
      ? new THREE.Vector3(scale[0] ?? 1, scale[1] ?? 1, scale[2] ?? 1)
      : new THREE.Vector3(1, 1, 1);
    m.compose(p, q, s);
    g.applyMatrix4(m);
  }

  if (!g.attributes.normal) {
    g.computeVertexNormals();
  }
  if (uvScale !== null) {
    applyBoxUV(g, uvScale);
  } else if (!g.attributes.uv) {
    applyBoxUV(g, 2.0);
  }
  return g;
}

/**
 * Merge an array of BufferGeometries into a single draw-call-friendly BufferGeometry.
 * Safely normalizes indexed vs non-indexed and guarantees position, normal, uv.
 */
export function mergeGeometries(geometries) {
  const list = [];
  let totalVerts = 0;

  for (let i = 0; i < geometries.length; i++) {
    const src = geometries[i];
    if (!src) continue;
    const g = src.index ? src.toNonIndexed() : src;
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) applyBoxUV(g, 2.0);
    const count = g.attributes.position.count;
    if (count === 0) continue;
    list.push(g);
    totalVerts += count;
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);

  let vOffset = 0;
  for (let i = 0; i < list.length; i++) {
    const g = list[i];
    const pAttr = g.attributes.position;
    const nAttr = g.attributes.normal;
    const uAttr = g.attributes.uv;
    const count = pAttr.count;

    positions.set(pAttr.array.subarray(0, count * 3), vOffset * 3);
    normals.set(nAttr.array.subarray(0, count * 3), vOffset * 3);
    uvs.set(uAttr.array.subarray(0, count * 2), vOffset * 2);
    vOffset += count;
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Create a centered ExtrudeGeometry along Z from 2D points [[x, y], ...].
 */
export function extrudePolygon(points, depth, bevel = {}) {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    shape.lineTo(points[i][0], points[i][1]);
  }
  shape.closePath();

  const bSize = bevel.size ?? 0.008;
  const bThick = bevel.thickness ?? 0.008;
  const bSegs = bevel.segments ?? 2;
  const geom = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bSize > 0 && bThick > 0,
    bevelSize: bSize,
    bevelThickness: bThick,
    bevelSegments: bSegs,
    curveSegments: bevel.curveSegments ?? 6,
  });
  geom.translate(0, 0, -depth * 0.5);
  return geom;
}

/**
 * Create a centered beveled box using ExtrudeGeometry for crisp edge highlights.
 */
export function beveledBox(w, h, d, b = 0.006, segs = 2) {
  const hw = Math.max(0.002, w * 0.5 - b);
  const hh = Math.max(0.002, h * 0.5 - b);
  const dd = Math.max(0.002, d - b * 2);
  const shape = new THREE.Shape();
  shape.moveTo(-hw, -hh);
  shape.lineTo(hw, -hh);
  shape.lineTo(hw, hh);
  shape.lineTo(-hw, hh);
  shape.closePath();

  const g = new THREE.ExtrudeGeometry(shape, {
    depth: dd,
    bevelEnabled: true,
    bevelSize: b,
    bevelThickness: b,
    bevelSegments: segs,
  });
  g.translate(0, 0, -dd * 0.5);
  return g;
}

/**
 * Create a regular polygon (e.g. hexagon/octagon) beveled slab along Z.
 */
export function beveledPolygon(sides, radius, depth, b = 0.015, rotOffset = 0) {
  const pts = [];
  const r = Math.max(0.005, radius - b);
  for (let i = 0; i < sides; i++) {
    const a = rotOffset + (i / sides) * Math.PI * 2;
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  const dd = Math.max(0.004, depth - b * 2);
  return extrudePolygon(pts, dd, { size: b, thickness: b, segments: 2 });
}
