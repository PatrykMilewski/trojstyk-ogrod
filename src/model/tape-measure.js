const tapeIgnoredGroups = new Set(['lawn-blade-detail', 'icon-floor-dimensions', 'tank-boundary-dimensions-193']);
const tapeOnScreen = new Intl.NumberFormat('pl-PL', {maximumFractionDigits: 2});
const tapeLength = length => length < 1 ? Math.round(length * 100) + ' cm' : tapeOnScreen.format(length) + ' m';

function tapeSurfaceMatrix(THREE, mesh, instanceId) {
  if (instanceId === undefined) return mesh.matrixWorld;
  const matrix = new THREE.Matrix4();
  mesh.getMatrixAt(instanceId, matrix);
  return matrix.premultiply(mesh.matrixWorld);
}

function tapeAnchor(THREE, hit) {
  const {object, instanceId} = hit;
  const matrix = () => tapeSurfaceMatrix(THREE, object, instanceId);
  const local = hit.point.clone().applyMatrix4(matrix().clone().invert());
  return {
    point: () => local.clone().applyMatrix4(matrix()),
    visible(camera) {
      for (let node = object; node; node = node.parent) if (!node.visible) return false;
      return camera.layers.test(object.layers);
    }
  };
}

function tapeVisibleMaterial(material) {
  return material?.visible && material.colorWrite && !material.isShadowMaterial &&
    !(material.transparent && material.opacity < .01);
}

function tapeVisibleTexel(THREE) {
  const images = new WeakMap(), uv = new THREE.Vector2();
  function texturePixels(texture) {
    const source = texture.image;
    if (texture.isDataTexture && texture.format === THREE.RGBAFormat && texture.type === THREE.UnsignedByteType) return source;
    if (!source?.getContext) return null;
    let image = images.get(texture);
    if (!image || image.version !== texture.version) {
      const pixels = source.getContext('2d').getImageData(0, 0, source.width, source.height);
      image = {pixels, version: texture.version};
      images.set(texture, image);
    }
    return image.pixels;
  }
  function sample(texture, at, channel) {
    const pixels = texturePixels(texture);
    if (!pixels) return 1;
    if (texture.matrixAutoUpdate) texture.updateMatrix();
    texture.transformUv(uv.copy(at));
    const {width, height, data} = pixels;
    const px = Math.min(width - 1, Math.max(0, Math.floor(uv.x * width)));
    const py = Math.min(height - 1, Math.max(0, Math.floor(uv.y * height)));
    return data[(py * width + px) * 4 + channel] / 255;
  }
  return hit => {
    const {material} = hit.object;
    const mat = Array.isArray(material) ? material[hit.face?.materialIndex ?? 0] : material;
    if (!tapeVisibleMaterial(mat)) return false;
    if (!mat.alphaTest || !hit.uv) return true;
    const alpha = mat.map ? sample(mat.map, hit.uv, 3) : 1;
    const mask = mat.alphaMap ? sample(mat.alphaMap, hit.uv, 1) : 1;
    return mat.opacity * alpha * mask >= mat.alphaTest;
  };
}

// The map and lawns each contain over half a million vertices. Nearby triangles
// are stored consecutively, so bounds per index range keep live picking local.
function tapeTriangleRanges(THREE, geometry) {
  const pos = geometry.attributes.position, index = geometry.index;
  const count = index?.count ?? pos.count, ranges = [], v = new THREE.Vector3();
  for (let start = 0; start < count; start += 768) {
    const end = Math.min(start + 768, count), bounds = new THREE.Box3();
    for (let i = start; i < end; i++) {
      v.fromBufferAttribute(pos, index ? index.getX(i) : i);
      bounds.expandByPoint(v);
    }
    ranges.push({start, end, bounds});
  }
  return {ranges, pos, index, posVersion: pos.version, indexVersion: index?.version};
}

function tapeMeshHits(THREE) {
  const cache = new WeakMap(), inverse = new THREE.Matrix4(), localRay = new THREE.Ray();
  return (object, raycaster) => {
    const geometry = object.geometry, pos = geometry.attributes.position, index = geometry.index;
    if (object.isInstancedMesh || object.isSkinnedMesh || geometry.morphAttributes.position ||
        (index?.count ?? pos.count) < 12000 || object.raycast !== THREE.Mesh.prototype.raycast) {
      return raycaster.intersectObject(object, false);
    }
    let partition = cache.get(geometry);
    if (!partition || partition.pos !== pos || partition.posVersion !== pos.version ||
        partition.index !== index || partition.indexVersion !== index?.version) {
      partition = tapeTriangleRanges(THREE, geometry);
      cache.set(geometry, partition);
    }
    localRay.copy(raycaster.ray).applyMatrix4(inverse.copy(object.matrixWorld).invert());
    const range = geometry.drawRange, limit = range.start + range.count, hits = [];
    // Three.js applies its normal material, backface and UV tests to each range.
    try {
      geometry.drawRange = {start: 0, count: 0};
      for (const part of partition.ranges) {
        const begin = Math.max(part.start, range.start), end = Math.min(part.end, limit);
        if (end <= begin || !localRay.intersectsBox(part.bounds)) continue;
        geometry.drawRange.start = begin;
        geometry.drawRange.count = end - begin;
        object.raycast(raycaster, hits);
      }
    } finally { geometry.drawRange = range; }
    return hits.sort((a,b) => a.distance - b.distance);
  };
}

export function createTapePicker(THREE, scene, ignoredRoots = []) {
  const excluded = new Set(ignoredRoots);
  const raycaster = new THREE.Raycaster(), bounds = new THREE.Box3(), entry = new THREE.Vector3();
  const candidates = [], hits = tapeMeshHits(THREE), visible = tapeVisibleTexel(THREE);
  function visit(object) {
    if (!object.visible || excluded.has(object) || tapeIgnoredGroups.has(object.name)) return;
    if (object.isMesh && object.layers.test(raycaster.layers) &&
        (Array.isArray(object.material) ? object.material.some(tapeVisibleMaterial) : tapeVisibleMaterial(object.material))) {
      const geometry = object.isInstancedMesh ? object : object.geometry;
      if (!geometry.boundingBox) geometry.computeBoundingBox();
      bounds.copy(geometry.boundingBox).applyMatrix4(object.matrixWorld);
      const ray = raycaster.ray;
      if (ray.intersectBox(bounds, entry)) {
        const distance = bounds.containsPoint(ray.origin) ? 0 : ray.origin.distanceTo(entry);
        if (distance <= raycaster.far) candidates.push({object, distance});
      }
    }
    for (const child of object.children) visit(child);
  }
  return (ndc, camera) => {
    camera.updateWorldMatrix(true, false);
    raycaster.setFromCamera(ndc, camera);
    raycaster.layers.mask = camera.layers.mask;
    // The clipping planes intersect off-axis perspective rays farther from the eye.
    const cosine = -entry.copy(raycaster.ray.direction).transformDirection(camera.matrixWorldInverse).z;
    raycaster.near = Math.max(0, camera.near / cosine);
    raycaster.far = camera.far / cosine;
    candidates.length = 0;
    visit(scene);
    candidates.sort((a,b) => a.distance - b.distance);
    let best;
    for (const {object, distance} of candidates) {
      if (distance > raycaster.far) break;
      const hit = hits(object, raycaster).find(visible);
      if (hit && (!best || hit.distance < best.distance)) { best = hit; raycaster.far = hit.distance; }
    }
    return best ? tapeAnchor(THREE, best) : null;
  };
}

function tapeGraphic(svg, preview) {
  const element = name => svg.ownerDocument.createElementNS('http://www.w3.org/2000/svg', name);
  const group = element('g'), line = element('line'), text = element('text');
  const dots = [element('circle'), element('circle')];
  for (const dot of dots) dot.setAttribute('r', '4');
  if (preview) group.setAttribute('class', 'draft');
  group.append(line, ...dots, text); svg.append(group);
  return {group, line, dots, text};
}

function tapeProject(anchor, camera, width, height) {
  if (!anchor?.visible(camera)) return null;
  const point = anchor.point(), p = point.clone().project(camera);
  if (!Number.isFinite(p.x) || p.z < -1 || p.z > 1) return null;
  return {point, x: (1 + p.x) * width / 2, y: (1 - p.y) * height / 2};
}

function paintTape(segment, camera, width, height) {
  const {group, line, dots, text} = segment.graphic;
  const a = tapeProject(segment.start, camera, width, height);
  const b = tapeProject(segment.end, camera, width, height);
  group.style.display = a && (!segment.end || b) ? '' : 'none';
  if (!a) return;
  for (const [i,p] of [a,b].entries()) {
    dots[i].style.display = p ? '' : 'none';
    if (p) { dots[i].setAttribute('cx', p.x); dots[i].setAttribute('cy', p.y); }
  }
  line.style.display = text.style.display = b ? '' : 'none';
  if (!b) return;
  line.setAttribute('x1', a.x); line.setAttribute('y1', a.y);
  line.setAttribute('x2', b.x); line.setAttribute('y2', b.y);
  text.setAttribute('x', (a.x + b.x) / 2);
  text.setAttribute('y', (a.y + b.y) / 2 - 9);
  text.textContent = tapeLength(a.point.distanceTo(b.point));
}

export function setupTapeMeasure({THREE, scene, canvas, getCamera, ignoredRoots = []}) {
  const pick = createTapePicker(THREE, scene, ignoredRoots);
  const doc = canvas.ownerDocument, element = id => doc.getElementById('tape-' + id);
  const svg = element('overlay'), panel = element('controls'), toggle = element('toggle'), status = element('status');
  const segments = [];
  let active = false, draft = null, pointer = null, frame = 0;
  const previousView = new THREE.Matrix4(), currentView = new THREE.Matrix4();

  function sync() {
    panel.hidden = !active;
    svg.style.display = active ? '' : 'none';
    toggle.setAttribute('aria-pressed', String(active));
    canvas.classList.toggle('measuring', active);
    status.textContent = draft ? 'Wskaż koniec odcinka' : 'Wskaż początek odcinka';
    element('clear').disabled = !draft && !segments.length;
  }

  function update() {
    if (!active || (!draft && !segments.length)) return;
    const rect = canvas.getBoundingClientRect(), camera = getCamera();
    currentView.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    if (draft && pointer && !currentView.equals(previousView)) hover(pointer);
    previousView.copy(currentView);
    for (const s of segments) paintTape(s, camera, rect.width, rect.height);
    if (draft) paintTape(draft, camera, rect.width, rect.height);
  }

  function hover(ndc) {
    pointer = ndc;
    if (!active || !draft || frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      if (!draft) return;
      draft.end = pointer ? pick(pointer, getCamera()) : null;
      update();
    });
  }

  function tap(ndc) {
    if (!active) return false;
    const anchor = pick(ndc, getCamera());
    if (!anchor) return true;
    if (draft) {
      if (anchor.point().distanceToSquared(draft.start.point()) < 1e-8) return true;
      draft.end = anchor;
      draft.graphic.group.removeAttribute('class');
      segments.push(draft); draft = null;
    } else {
      draft = {start: anchor, end: null, graphic: tapeGraphic(svg, true)};
    }
    pointer = null;
    sync(); update(); return true;
  }

  function cancel() {
    draft?.graphic.group.remove(); draft = null; pointer = null;
    if (frame) { cancelAnimationFrame(frame); frame = 0; }
  }

  function activate(value) {
    cancel(); active = value; sync(); update();
  }

  toggle.addEventListener('click', () => activate(!active));
  element('end').addEventListener('click', () => activate(false));
  element('clear').addEventListener('click', () => {
    cancel();
    for (const s of segments.splice(0)) s.graphic.group.remove();
    sync();
  });
  const pointAt = event => {
    if (!active || !draft || !event.isPrimary) return;
    const r = canvas.getBoundingClientRect();
    hover({x: 2 * (event.clientX - r.left) / r.width - 1, y: 1 - 2 * (event.clientY - r.top) / r.height});
  };
  canvas.addEventListener('pointermove', pointAt);
  canvas.addEventListener('pointerdown', pointAt);
  canvas.addEventListener('pointerleave', () => hover(null));
  doc.addEventListener('keydown', event => {
    if (!active || event.key !== 'Escape' || event.target?.closest?.('dialog[open]')) return;
    event.preventDefault(); event.stopImmediatePropagation();
    if (draft) { cancel(); sync(); } else activate(false);
  }, true);
  sync();
  return {tap, update, getState: () => ({
    active, pending: Boolean(draft), lengths: segments.map(s => s.start.point().distanceTo(s.end.point()))
  })};
}
