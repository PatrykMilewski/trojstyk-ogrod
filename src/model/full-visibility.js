// A patch is made only from authored opaque triangles sharing exact boundary edges.
// Intersecting all inward edge planes preserves notches. A ring enclosing a hole is never merged.
function visibilityBoundary(a, b) {
  const edges = new Map(),
    removed = new Set();
  for (const ring of [a, b])
    for (let i = 0; i < ring.length; i++) {
      const from = ring[i],
        to = ring[(i + 1) % ring.length],
        f = from + ',' + to,
        r = to + ',' + from;
      if (edges.has(r)) {
        edges.delete(r);
        removed.add(r);
      } else if (edges.has(f) || removed.has(f) || removed.has(r)) return null;
      else edges.set(f, [from, to]);
    }
  if (!removed.size || edges.size < 3) return null;
  const next = new Map();
  for (const [from, to] of edges.values()) {
    if (next.has(from)) return null;
    next.set(from, to);
  }
  const first = next.keys().next().value,
    ring = [];
  let at = first;
  do {
    ring.push(at);
    at = next.get(at);
    if (at === undefined || ring.length > edges.size) return null;
  } while (at !== first);
  return ring.length === edges.size ? ring : null;
}

function convexEnough(points, ring, normal) {
  for (let i = 0; i < ring.length; i++) {
    const a = points[ring[i]],
      b = points[ring[(i + 1) % ring.length]],
      c = points[ring[(i + 2) % ring.length]];
    const ux = b.x - a.x,
      uy = b.y - a.y,
      uz = b.z - a.z,
      vx = c.x - b.x,
      vy = c.y - b.y,
      vz = c.z - b.z;
    if ((uy * vz - uz * vy) * normal.x + (uz * vx - ux * vz) * normal.y + (ux * vy - uy * vx) * normal.z < -0.000002)
      return false;
  }
  return true;
}

function joinVisibilityFaces(points, faces) {
  for (let pass = 0; pass < 12; pass++) {
    const edges = new Map();
    let merged = false;
    for (const face of faces)
      if (face.live) {
        let partner = null;
        for (let i = 0; i < face.ring.length; i++) {
          const a = face.ring[i],
            b = face.ring[(i + 1) % face.ring.length],
            other = edges.get(b + ',' + a);
          if (!other?.live || other.normal.dot(face.normal) < 0.9999999) continue;
          const boundary = visibilityBoundary(face.ring, other.ring);
          if (!boundary || !convexEnough(points, boundary, face.normal)) continue;
          other.live = false;
          face.ring = boundary;
          face.triangles.push(...other.triangles);
          face.area += other.area;
          partner = other;
          merged = true;
          break;
        }
        if (!partner)
          for (let i = 0; i < face.ring.length; i++)
            edges.set(face.ring[i] + ',' + face.ring[(i + 1) % face.ring.length], face);
      }
    if (!merged) break;
  }
  return faces.filter((f) => f.live && f.area > 0.42);
}

function solidVisibilityMaterial(THREE, m) {
  return (
    m?.isMeshStandardMaterial &&
    m.visible &&
    m.colorWrite &&
    m.opacity === 1 &&
    !m.transparent &&
    !m.transmission &&
    !m.alphaTest &&
    !m.alphaHash &&
    !m.alphaToCoverage &&
    !m.wireframe &&
    !m.displacementMap &&
    !m.stencilWrite &&
    !m.polygonOffset &&
    !m.clippingPlanes?.length &&
    m.depthWrite &&
    m.depthTest &&
    m.onBeforeRender === THREE.Material.prototype.onBeforeRender &&
    (m.depthFunc === THREE.LessEqualDepth || m.depthFunc === THREE.LessDepth) &&
    (m.blending === THREE.NormalBlending || m.blending === THREE.NoBlending) &&
    m.onBeforeCompile === THREE.Material.prototype.onBeforeCompile
  );
}
function opaqueForVisibility(THREE, mesh) {
  if (
    mesh.type !== 'Mesh' ||
    mesh.isInstancedMesh ||
    mesh.isSkinnedMesh ||
    mesh.isBatchedMesh ||
    mesh.morphTargetInfluences ||
    mesh.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender
  )
    return false;
  const m = mesh.material;
  if (!Array.isArray(m)) return solidVisibilityMaterial(THREE, m);
  let end = 0;
  for (const g of mesh.geometry.groups) {
    if (g.start !== end || !solidVisibilityMaterial(THREE, m[g.materialIndex]) || m[g.materialIndex].side !== m[0]?.side)
      return false;
    end += g.count;
  }
  return end > 0 && end === (mesh.geometry.index?.count ?? mesh.geometry.attributes.position.count);
}

function getVisibilityPatches(THREE, mesh) {
  const geometry = mesh.geometry,
    pos = geometry.attributes.position,
    index = geometry.index,
    count = index?.count ?? pos?.count;
  if (
    !pos ||
    count > 12000 ||
    geometry.drawRange.start ||
    geometry.drawRange.count !== Infinity ||
    Math.abs(mesh.matrixWorld.determinant()) < 1e-12
  )
    return null;
  const points = [],
    vertexIds = [],
    unique = new Map();
  for (let i = 0; i < pos.count; i++) {
    const p = new THREE.Vector3().fromBufferAttribute(pos, i),
      id = p.x + ',' + p.y + ',' + p.z;
    if (!unique.has(id)) {
      unique.set(id, points.length);
      points.push(p.applyMatrix4(mesh.matrixWorld));
    }
    vertexIds.push(unique.get(id));
  }
  const faces = [],
    mirrored = mesh.matrixWorld.determinant() < 0;
  for (let i = 0; i < count; i += 3) {
    const ids = [0, 1, 2].map((j) => vertexIds[index?.getX(i + j) ?? i + j]);
    if (mirrored) [ids[1], ids[2]] = [ids[2], ids[1]];
    const [a, b, c] = ids.map((id) => points[id]);
    const normal = b.clone().sub(a).cross(c.clone().sub(a)),
      area = normal.length() / 2;
    if (area <= 1e-8) continue;
    normal.multiplyScalar(0.5 / area);
    faces.push({ ring: ids, normal, triangles: [{ ids, normal }], area, live: true });
  }
  const patches = joinVisibilityFaces(points, faces).map((face) => {
    const vertices = [...new Set(face.triangles.flatMap((t) => t.ids))].map((id) => points[id]);
    const n = face.normal,
      distance = vertices.map((p) => n.dot(p));
    return {
      ring: face.ring.map((id) => points[id]),
      n,
      low: Math.min(...distance),
      high: Math.max(...distance),
      err: Math.max(...face.triangles.map((t) => t.normal.distanceTo(n))),
      radius: Math.max(...vertices.map((p) => p.distanceTo(vertices[0]))),
      origin: vertices[0],
      area: face.area,
      box: new THREE.Box3().setFromPoints(vertices),
    };
  });
  return patches.length
    ? {
        mesh,
        geometry,
        pos,
        index,
        v: pos.version,
        iv: index?.version,
        world: mesh.matrixWorld.clone(),
        diameter: new THREE.Box3().setFromPoints(points).getSize(new THREE.Vector3()).length(),
        patches,
      }
    : null;
}

function stillAnOccluder(THREE, record, scene, camera) {
  const { mesh, geometry } = record;
  if (
    !opaqueForVisibility(THREE, mesh) ||
    !camera.layers.test(mesh.layers) ||
    !record.world.equals(mesh.matrixWorld) ||
    mesh.geometry !== geometry ||
    geometry.attributes.position !== record.pos ||
    record.pos.version !== record.v ||
    geometry.index !== record.index ||
    geometry.index?.version !== record.iv ||
    geometry.drawRange.count !== Infinity ||
    geometry.drawRange.start
  )
    return false;
  let object = mesh;
  while (object?.visible && object !== scene) object = object.parent;
  return object === scene;
}

function boxData(box) {
  const { min: a, max: b } = box;
  return [(a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2, (b.x - a.x) / 2, (b.y - a.y) / 2, (b.z - a.z) / 2];
}

function buildVisibilityTree(THREE, items, start, end) {
  const bbox = new THREE.Box3();
  for (let i = start; i < end; i++) bbox.union(items[i].box);
  const node = { bounds: boxData(bbox), start, end, left: null, right: null };
  if (end - start <= 10) return node;
  const extent = node.bounds.slice(3),
    axis = extent.indexOf(Math.max(...extent));
  const sorted = items.slice(start, end).sort((a, b) => a.bounds[axis] - b.bounds[axis]);
  for (let i = 0; i < sorted.length; i++) items[start + i] = sorted[i];
  const mid = (start + end) >> 1;
  node.left = buildVisibilityTree(THREE, items, start, mid);
  node.right = buildVisibilityTree(THREE, items, mid, end);
  return node;
}

function depthOccludee(THREE, m) {
  return (
    m?.depthTest &&
    !m.stencilWrite &&
    m.onBeforeRender === THREE.Material.prototype.onBeforeRender &&
    (m.depthFunc === THREE.LessDepth || m.depthFunc === THREE.LessEqualDepth) &&
    !m.polygonOffset &&
    !m.displacementMap &&
    !m.isShaderMaterial &&
    m.onBeforeCompile === THREE.Material.prototype.onBeforeCompile
  );
}
function addVisibilityExtras(THREE, set, homes, batchMeshes, items) {
  const extras = [];
  function visit(o) {
    if (!o.visible || (set.root.isScene && (homes.includes(o) || o.name.endsWith('-interior')))) return;
    for (const child of o.children) visit(child);
    if (
      !o.frustumCulled ||
      !o.isMesh ||
      o.isSkinnedMesh ||
      o.isBatchedMesh ||
      o.morphTargetInfluences ||
      o.children.length ||
      batchMeshes.has(o) ||
      o.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender ||
      o.onAfterRender !== THREE.Object3D.prototype.onAfterRender
    )
      return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    if (!mats.every((m) => depthOccludee(THREE, m))) return;
    const g = o.geometry;
    if (!g.attributes.position) return;
    let bound;
    if (o.isInstancedMesh) {
      if (!o.boundingSphere) o.computeBoundingSphere();
      bound = o.boundingSphere.getBoundingBox(new THREE.Box3());
    } else {
      if (!g.boundingBox) g.computeBoundingBox();
      bound = g.boundingBox.clone();
    }
    bound.applyMatrix4(o.matrixWorld);
    if (bound.isEmpty()) return;
    const record = {
      extra: true,
      mesh: o,
      g,
      pos: g.attributes.position,
      v: g.attributes.position.version,
      world: o.matrixWorld.clone(),
      instance: o.instanceMatrix,
      iv: o.instanceMatrix?.version,
      count: o.count,
      parent: o.parent,
    };
    items.push({ record, box: bound, bounds: boxData(bound) });
    extras.push(record);
  }
  for (const child of set.root.children) visit(child);
  return extras;
}
function makeVisibilityTree(THREE, set, homes) {
  const items = [],
    batchMeshes = new Set();
  for (const batch of set.batches)
    for (const record of batch.members) {
      batchMeshes.add(record.mesh);
      if (!record.mesh.frustumCulled || record.mesh.isLine || !depthOccludee(THREE, record.material)) continue;
      const box = record.geometry.boundingBox.clone().applyMatrix4(record.world);
      if (box.isEmpty()) continue;
      items.push({ record, box, bounds: boxData(box) });
    }
  const extras = addVisibilityExtras(THREE, set, homes, batchMeshes, items);
  return { items, extras, tree: items.length ? buildVisibilityTree(THREE, items, 0, items.length) : null };
}

function visibilityPlane(x, y, z, w) {
  return [x, y, z, w, Math.abs(x), Math.abs(y), Math.abs(z)];
}

// Standard WebGL perspective depth is affine in 1/z. Require three distinct depth-buffer levels
// at the patch's farthest visible depth, including the oblique rays at the viewport corners.
function visibilityDepthMargin(camera, patch, eye, direction, rayCosine, levels) {
  if (camera.isOrthographicCamera) return (3 * (camera.far - camera.near)) / levels;
  const { min, max } = patch.box;
  const z = Math.min(
    camera.far,
    direction.x * ((direction.x > 0 ? max.x : min.x) - eye.x) +
      direction.y * ((direction.y > 0 ? max.y : min.y) - eye.y) +
      direction.z * ((direction.z > 0 ? max.z : min.z) - eye.z),
  );
  const step = (3 * (1 / camera.near - 1 / camera.far)) / levels;
  if (z <= 0 || z * step >= 1) return Infinity;
  return (z * z * step) / ((1 - z * step) * rayCosine);
}

function projectionCone(THREE, patch, material, eye, direction, near, screen) {
  const { n, ring, origin } = patch;
  const signed = eye ? n.dot(eye) - n.dot(origin) : -n.dot(direction);
  const error = eye
    ? patch.err * (eye.distanceTo(origin) + patch.radius) + patch.high - patch.low + 0.002
    : patch.err + 0.00001;
  if (Math.abs(signed) <= error || (signed > 0 ? material.side === THREE.BackSide : material.side === THREE.FrontSide))
    return null;
  const intersectsNear = ring.some((p) => near.distanceToPoint(p) < 0.003);
  const sign = signed > 0 ? 1 : -1;
  const planes = [visibilityPlane(-sign * n.x, -sign * n.y, -sign * n.z, sign > 0 ? patch.low : -patch.high)];
  if (intersectsNear) {
    const nn = near.normal,
      front = sign > 0 ? patch.high : -patch.low;
    let vx, vy, vz, d;
    if (eye) {
      const a = sign * n.dot(eye) - front - 0.004,
        b = -near.distanceToPoint(eye);
      vx = a * nn.x + b * sign * n.x;
      vy = a * nn.y + b * sign * n.y;
      vz = a * nn.z + b * sign * n.z;
      d = -vx * eye.x - vy * eye.y - vz * eye.z;
    } else {
      const f = (sign * n.dot(direction)) / nn.dot(direction);
      vx = sign * n.x - f * nn.x;
      vy = sign * n.y - f * nn.y;
      vz = sign * n.z - f * nn.z;
      d = -front - f * near.constant - 0.004;
    }
    const l = Math.hypot(vx, vy, vz);
    if (l < 1e-10) return null;
    planes.push(visibilityPlane(vx / l, vy / l, vz / l, d / l));
  }
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i],
      b = ring[(i + 1) % ring.length],
      ex = b.x - a.x,
      ey = b.y - a.y,
      ez = b.z - a.z;
    const rx = eye ? a.x - eye.x : direction.x,
      ry = eye ? a.y - eye.y : direction.y,
      rz = eye ? a.z - eye.z : direction.z;
    let x = ey * rz - ez * ry,
      y = ez * rx - ex * rz,
      z = ex * ry - ey * rx;
    const len = Math.hypot(x, y, z);
    if (len < 0.0000001) return null;
    x *= sign / len;
    y *= sign / len;
    z *= sign / len;
    const w = -x * a.x - y * a.y - z * a.z;
    if (!screen.every((p) => x * p.x + y * p.y + z * p.z + w > 0.004)) planes.push(visibilityPlane(x, y, z, w));
  }
  return planes;
}

function coneClass(planes, b) {
  let inside = true;
  for (const p of planes) {
    const distance = p[0] * b[0] + p[1] * b[1] + p[2] * b[2] + p[3];
    const extent = p[4] * b[3] + p[5] * b[4] + p[6] * b[5];
    if (distance + extent < 0.003) return -1;
    if (distance - extent < 0.003) inside = false;
  }
  return inside ? 1 : 0;
}

function markVisibility(node, items, planes, tick, frustum) {
  const result = coneClass(planes, node.bounds);
  if (frustum ? result > 0 : result < 0) return 0;
  if ((frustum ? result < 0 : result > 0) || !node.left) {
    const all = frustum ? result < 0 : result > 0;
    let benefit = 0;
    for (let i = node.start; i < node.end; i++) {
      const item = items[i],
        r = item.record;
      if (r.hiddenVisibilityTick === tick || (r.extra && frustum)) continue;
      if (!all) {
        const relation = coneClass(planes, item.bounds);
        if (frustum ? relation >= 0 : relation <= 0) continue;
      }
      r.hiddenVisibilityTick = tick;
      benefit += r.extra ? 8 : 1;
    }
    return benefit;
  }
  return markVisibility(node.left, items, planes, tick, frustum) + markVisibility(node.right, items, planes, tick, frustum);
}

// Visibility decisions apply only to the current color pass. The caller restores any temporarily hidden source meshes.
export function createFullVisibility(THREE, scene, { occlusion = true, frustum = true, renderer } = {}) {
  const geometrySets = new WeakMap(),
    seen = new WeakSet(),
    knownHomes = new WeakSet(),
    surfaces = [];
  const project = new THREE.Matrix4(),
    clip = new THREE.Frustum(),
    eye = new THREE.Vector3(),
    direction = new THREE.Vector3();
  let outsideReady = false,
    clipPlanes = [],
    cones = [],
    tick = 0,
    activeHomes = [];
  const previousEye = new THREE.Vector3(Infinity, 0, 0),
    previousDirection = new THREE.Vector3();
  let previousCamera,
    shortlist = [],
    cursor = 0,
    refreshAt = 0,
    wide = null;
  const gl = renderer?.getContext?.();
  const bits = gl ? gl.getParameter(gl.DEPTH_BITS) : 16;
  const levels = 2 ** Math.min(24, bits) - 1;
  let rayCosine = 1;
  const screen = Array.from({ length: 8 }, () => new THREE.Vector3());
  function scan(mesh) {
    if (
      seen.has(mesh) ||
      !/(roof|wall|slab|ceiling|floor|facade|partition|door|leaf|lintel|finish|g-hall|g-bath)/i.test(mesh.name) ||
      !opaqueForVisibility(THREE, mesh)
    )
      return;
    seen.add(mesh);
    const source = getVisibilityPatches(THREE, mesh);
    if (source) surfaces.push(source);
  }
  return {
    begin(camera, homes, pixel = 0) {
      activeHomes = homes;
      tick++;
      cones = [];
      clipPlanes = [];
      if (
        !(camera?.isPerspectiveCamera || camera?.isOrthographicCamera) ||
        camera.isArrayCamera ||
        camera.reversedDepth ||
        camera.coordinateSystem !== THREE.WebGLCoordinateSystem ||
        scene.overrideMaterial ||
        renderer?.clippingPlanes?.length ||
        renderer?.xr?.isPresenting ||
        renderer?.getRenderTarget?.() ||
        !levels ||
        renderer?.capabilities?.logarithmicDepthBuffer
      )
        return false;
      camera.updateWorldMatrix(true, false);
      project.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      clip.setFromProjectionMatrix(project, camera.coordinateSystem, camera.reversedDepth);
      // A negative bias makes boxes on a clipping boundary stay in the color pass.
      clipPlanes = clip.planes.map(({ normal: n, constant: d }) => visibilityPlane(n.x, n.y, n.z, d + 0.006));
      if (!occlusion) return true;
      if (!outsideReady) {
        for (const root of scene.children) if (root.isMesh || root.name.startsWith('house-')) root.traverse(scan);
        outsideReady = true;
      }
      for (const home of homes)
        if (home?.visible && !knownHomes.has(home)) {
          home.traverse(scan);
          knownHomes.add(home);
        }
      eye.setFromMatrixPosition(camera.matrixWorld);
      camera.getWorldDirection(direction);
      for (let i = 0; i < 8; i++) screen[i].set(i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1).unproject(camera);
      rayCosine = 1;
      if (camera.isPerspectiveCamera)
        for (let i = 4; i < 8; i++) {
          const p = screen[i],
            dx = p.x - eye.x,
            dy = p.y - eye.y,
            dz = p.z - eye.z;
          rayCosine = Math.min(rayCosine, (direction.x * dx + direction.y * dy + direction.z * dz) / Math.hypot(dx, dy, dz));
        }
      const refresh =
        previousCamera !== camera ||
        direction.dot(previousDirection) < 0.985 ||
        (camera.isPerspectiveCamera && previousEye.distanceToSquared(eye) > 2.25) ||
        tick >= refreshAt;
      if (refresh) {
        previousCamera = camera;
        previousDirection.copy(direction);
        previousEye.copy(eye);
        refreshAt = tick + 80;
        shortlist = [];
        cursor = 0;
        wide = null;
        for (const source of surfaces) {
          if (!source.mesh.visible) continue;
          if (
            !source.world.equals(source.mesh.matrixWorld) &&
            source.pos.count <= 48 &&
            source.mesh.geometry === source.geometry
          ) {
            const revised = getVisibilityPatches(THREE, source.mesh);
            if (revised) Object.assign(source, revised);
          }
          if (!stillAnOccluder(THREE, source, scene, camera)) continue;
          for (const patch of source.patches) {
            if (!clip.intersectsBox(patch.box)) continue;
            const distance = camera.isPerspectiveCamera ? Math.max(0.7, patch.box.distanceToPoint(eye)) : 1;
            const score = patch.area / (distance * distance);
            if (score > (camera.isPerspectiveCamera ? 0.035 : 3)) shortlist.push({ source, patch, score, benefit: 0 });
          }
        }
        shortlist.sort((a, b) => b.score - a.score);
        shortlist.length = Math.min(64, shortlist.length);
      }
      const select = (entry) => {
        if (!entry || entry.last === tick) return;
        entry.last = tick;
        const { source, patch } = entry;
        if (source.diameter < pixel || !stillAnOccluder(THREE, source, scene, camera)) return;
        const m = source.mesh.material;
        const planes = projectionCone(
          THREE,
          patch,
          Array.isArray(m) ? m[0] : m,
          camera.isPerspectiveCamera ? eye : null,
          direction,
          clip.planes[5],
          screen,
        );
        if (!planes) return;
        const margin = visibilityDepthMargin(camera, patch, eye, direction, rayCosine, levels);
        if (!Number.isFinite(margin) || margin < 0) return;
        planes[0][3] -= Math.max(0, margin - 0.003);
        entry.planes = planes;
        entry.benefit = 0;
        cones.push(entry);
        if (planes.length === 1) wide = entry;
      };
      select(wide);
      if (cones.length && cones[0].planes.length === 1) return true;
      wide = null;
      const recent = shortlist.filter((e) => e.benefit > 0).sort((a, b) => b.benefit - a.benefit);
      for (const entry of recent.slice(0, 5)) select(entry);
      const budget = camera.isPerspectiveCamera ? 8 : 10;
      for (let i = 0; i < shortlist.length && cones.length < budget; i++) select(shortlist[cursor++ % shortlist.length]);
      return true;
    },
    mark(set, hidden) {
      if (!geometrySets.has(set)) geometrySets.set(set, makeVisibilityTree(THREE, set, activeHomes));
      const { tree, items, extras } = geometrySets.get(set);
      if (!tree) return;
      if (frustum) markVisibility(tree, items, clipPlanes, tick, true);
      for (const entry of cones) entry.benefit += markVisibility(tree, items, entry.planes, tick, false);
      for (const r of extras)
        if (r.hiddenVisibilityTick === tick) {
          const o = r.mesh,
            g = o.geometry,
            m = o.material;
          if (
            !o.frustumCulled ||
            o.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender ||
            o.onAfterRender !== THREE.Object3D.prototype.onAfterRender ||
            !o.visible ||
            o.parent !== r.parent ||
            g !== r.g ||
            g.attributes.position !== r.pos ||
            r.pos.version !== r.v ||
            o.instanceMatrix !== r.instance ||
            o.instanceMatrix?.version !== r.iv ||
            o.count !== r.count ||
            !o.matrixWorld.equals(r.world)
          )
            continue;
          if (!(Array.isArray(m) ? m.every((v) => depthOccludee(THREE, v)) : depthOccludee(THREE, m))) continue;
          o.visible = false;
          hidden.push(o);
        }
    },
    hidden(record) {
      return (
        record.hiddenVisibilityTick === tick &&
        record.mesh.frustumCulled &&
        depthOccludee(THREE, record.material) &&
        record.mesh.onBeforeRender === THREE.Object3D.prototype.onBeforeRender &&
        record.mesh.onAfterRender === THREE.Object3D.prototype.onAfterRender
      );
    },
  };
}
