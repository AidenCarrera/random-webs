import * as THREE from "three";

/** Traces a rounded rectangle on a shape, or on a path that cuts a hole. */
export function traceRoundedBox(path, { x, y, width, height }, radius) {
  const right = x + width - radius;
  const top = y + height - radius;
  path.moveTo(x + radius, y);
  path.absarc(right, y + radius, radius, -Math.PI / 2, 0);
  path.absarc(right, top, radius, 0, Math.PI / 2);
  path.absarc(x + radius, top, radius, Math.PI / 2, Math.PI);
  path.absarc(x + radius, y + radius, radius, Math.PI, Math.PI * 1.5);
  return path;
}

export const roundedBox = (box, radius) =>
  traceRoundedBox(new THREE.Shape(), box, radius);

/** Thickens a shape, with its beveled edge kept inside the outline. */
export function extrude(shape, depth, bevel, bevelSegments = 4) {
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelOffset: -bevel,
    bevelSegments,
    curveSegments: 24,
  });

  // Thin triangles get slightly wrong normals, which show up as hairlines.
  const { normal, position } = geometry.attributes;
  const top = depth + bevel;
  for (let i = 0; i < normal.count; i += 3) {
    const corners = [i, i + 1, i + 2];
    const isTop = corners.every(
      (corner) => Math.abs(position.getZ(corner) - top) < 1e-5,
    );
    if (isTop) corners.forEach((corner) => normal.setXYZ(corner, 0, 0, 1));
  }
  return geometry;
}

/** Spins a [radius, height] profile around the vertical axis. */
export const spin = (profile, segments = 96) =>
  new THREE.LatheGeometry(
    profile.map(([radius, height]) => new THREE.Vector2(radius, height)),
    segments,
  );

/** The same, but facing the viewer. */
export const spinFacing = (profile, segments) =>
  spin(profile, segments).rotateX(Math.PI / 2);

/** Projects a texture straight onto a geometry from the front. */
export function projectTexture(
  geometry,
  scale,
  { isTurned = false, offset = 0 } = {},
) {
  const { position } = geometry.attributes;
  const uv = new Float32Array(position.count * 2);
  for (let i = 0; i < position.count; i++) {
    const across = position.getX(i) * scale + offset;
    const along =
      (position.getY(i) + position.getZ(i) * 0.5) * scale + offset * 1.7;
    uv.set(isTurned ? [along, across] : [across, along], i * 2);
  }
  geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return geometry;
}
