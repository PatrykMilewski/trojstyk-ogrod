function fullBatchCandidate(THREE, mesh) {
  if (
    (!mesh.isLine && mesh.type !== 'Mesh') ||
    mesh.isInstancedMesh ||
    mesh.isSkinnedMesh ||
    mesh.isBatchedMesh ||
    mesh.children.length ||
    mesh.animations.length ||
    mesh.userData.dynamic ||
    mesh.morphTargetInfluences ||
    (mesh.isLine && (mesh.material?.vertexColors || mesh.material?.map)) ||
    !mesh.visible ||
    !mesh.frustumCulled
  )
    return false;
  const { geometry, material } = mesh;
  if (
    mesh.customDepthMaterial ||
    mesh.customDistanceMaterial ||
    !(material?.isMeshStandardMaterial || (mesh.isLine && material?.type === 'LineBasicMaterial')) ||
    material.transparent ||
    material.transmission ||
    material.wireframe ||
    material.displacementMap ||
    material.normalMapType === THREE.ObjectSpaceNormalMap
  )
    return false;
  if (
    material.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile ||
    material.onBeforeRender !== THREE.Material.prototype.onBeforeRender ||
    material.customProgramCacheKey !== THREE.Material.prototype.customProgramCacheKey
  )
    return false;
  if (geometry.drawRange.start || geometry.drawRange.count !== Infinity || geometry.attributes.position.count > 21000)
    return false;
  return (
    Object.values(geometry.attributes).every(
      (a) =>
        a.array instanceof Float32Array &&
        !a.normalized &&
        !a.isInterleavedBufferAttribute &&
        a.usage === THREE.StaticDrawUsage,
    ) &&
    ['onBeforeRender', 'onAfterRender', 'onBeforeShadow', 'onAfterShadow'].every(
      (hook) => mesh[hook] === THREE.Object3D.prototype[hook],
    )
  );
}

const batchIgnoredMaterialKeys = new Set(['id', 'uuid', 'name', 'userData', 'version', '_listeners']);

// Direct reads keep frequently validated Three.js material fields monomorphic on mobile V8.
// Additional fields still use the general comparison below.
const fastMaterialKeys = new Set(
  'side blending vertexColors opacity transparent alphaHash blendSrc blendDst blendEquation blendSrcAlpha blendDstAlpha blendEquationAlpha blendAlpha depthFunc depthTest depthWrite stencilWriteMask stencilFunc stencilRef stencilFuncMask stencilFail stencilZFail stencilZPass stencilWrite clippingPlanes clipIntersection clipShadows shadowSide colorWrite precision polygonOffset polygonOffsetFactor polygonOffsetUnits dithering alphaToCoverage premultipliedAlpha forceSinglePass allowOverride visible toneMapped _alphaTest roughness metalness map lightMap lightMapIntensity aoMap aoMapIntensity emissiveIntensity emissiveMap bumpMap bumpScale normalMap normalMapType displacementMap displacementScale displacementBias roughnessMap metalnessMap alphaMap envMap envMapIntensity wireframe wireframeLinewidth wireframeLinecap wireframeLinejoin flatShading fog'.split(
    ' ',
  ),
);

function sharedMaterialState(a, b) {
  return (
    a.side === b.side &&
    a.blending === b.blending &&
    a.vertexColors === b.vertexColors &&
    a.opacity === b.opacity &&
    a.transparent === b.transparent &&
    a.alphaHash === b.alphaHash &&
    a.blendSrc === b.blendSrc &&
    a.blendDst === b.blendDst &&
    a.blendEquation === b.blendEquation &&
    a.blendSrcAlpha === b.blendSrcAlpha &&
    a.blendDstAlpha === b.blendDstAlpha &&
    a.blendEquationAlpha === b.blendEquationAlpha &&
    a.blendAlpha === b.blendAlpha &&
    a.depthFunc === b.depthFunc &&
    a.depthTest === b.depthTest &&
    a.depthWrite === b.depthWrite &&
    a.stencilWriteMask === b.stencilWriteMask &&
    a.stencilFunc === b.stencilFunc &&
    a.stencilRef === b.stencilRef &&
    a.stencilFuncMask === b.stencilFuncMask &&
    a.stencilFail === b.stencilFail &&
    a.stencilZFail === b.stencilZFail &&
    a.stencilZPass === b.stencilZPass &&
    a.stencilWrite === b.stencilWrite &&
    a.clippingPlanes === b.clippingPlanes &&
    a.clipIntersection === b.clipIntersection &&
    a.clipShadows === b.clipShadows &&
    a.shadowSide === b.shadowSide &&
    a.colorWrite === b.colorWrite &&
    a.precision === b.precision &&
    a.polygonOffset === b.polygonOffset &&
    a.polygonOffsetFactor === b.polygonOffsetFactor &&
    a.polygonOffsetUnits === b.polygonOffsetUnits &&
    a.dithering === b.dithering &&
    a.alphaToCoverage === b.alphaToCoverage &&
    a.premultipliedAlpha === b.premultipliedAlpha &&
    a.forceSinglePass === b.forceSinglePass &&
    a.allowOverride === b.allowOverride &&
    a.visible === b.visible &&
    a.toneMapped === b.toneMapped &&
    a._alphaTest === b._alphaTest &&
    a.roughness === b.roughness &&
    a.metalness === b.metalness &&
    a.map === b.map &&
    a.lightMap === b.lightMap &&
    a.lightMapIntensity === b.lightMapIntensity &&
    a.aoMap === b.aoMap &&
    a.aoMapIntensity === b.aoMapIntensity &&
    a.emissiveIntensity === b.emissiveIntensity &&
    a.emissiveMap === b.emissiveMap &&
    a.bumpMap === b.bumpMap &&
    a.bumpScale === b.bumpScale &&
    a.normalMap === b.normalMap &&
    a.normalMapType === b.normalMapType &&
    a.displacementMap === b.displacementMap &&
    a.displacementScale === b.displacementScale &&
    a.displacementBias === b.displacementBias &&
    a.roughnessMap === b.roughnessMap &&
    a.metalnessMap === b.metalnessMap &&
    a.alphaMap === b.alphaMap &&
    a.envMap === b.envMap &&
    a.envMapIntensity === b.envMapIntensity &&
    a.wireframe === b.wireframe &&
    a.wireframeLinewidth === b.wireframeLinewidth &&
    a.wireframeLinecap === b.wireframeLinecap &&
    a.wireframeLinejoin === b.wireframeLinejoin &&
    a.flatShading === b.flatShading &&
    a.fog === b.fog
  );
}

function batchMaterialData(material, cache) {
  if (cache.has(material)) return cache.get(material);
  let result = null;
  if (
    ['MeshStandardMaterial', 'LineBasicMaterial'].includes(material.type) &&
    !material.vertexColors &&
    !material.clippingPlanes &&
    !material.transparent
  ) {
    const values = [],
      vectors = [],
      signature = [];
    let supported = true;
    for (const key of Object.keys(material)) {
      if (batchIgnoredMaterialKeys.has(key)) continue;
      const value = material[key];
      if (value?.isColor || value?.isVector2 || value?.isEuler) {
        vectors.push([key, value.clone()]);
        if (key !== 'color') signature.push(key, value.toArray().join(','));
      } else if (value === null || ['number', 'string', 'boolean', 'undefined'].includes(typeof value) || value?.isTexture) {
        if (!fastMaterialKeys.has(key)) values.push([key, value]);
        if (key !== 'roughness' && key !== 'metalness') signature.push(key, value?.uuid ?? value);
      } else if (key !== 'defines' || JSON.stringify(value) !== '{"STANDARD":""}') {
        supported = false;
        break;
      }
    }
    if (supported)
      result = {
        key: JSON.stringify(signature),
        values,
        vectors,
        material,
        snapshot: { ...material },
        tick: -1,
        valid: false,
      };
  }
  cache.set(material, result);
  return result;
}

function materialMatches(state, tick) {
  if (!state) return true;
  if (state.tick === tick) return state.valid;
  state.tick = tick;
  state.valid = sharedMaterialState(state.material, state.snapshot) && state.material.version === state.snapshot.version;
  if (!state.valid) return false;
  const material = state.material;
  for (const pair of state.values)
    if (material[pair[0]] !== pair[1]) {
      state.valid = false;
      return false;
    }
  for (const pair of state.vectors)
    if (!pair[1].equals(material[pair[0]])) {
      state.valid = false;
      return false;
    }
  return state.valid;
}

function geometryProof(geometry, cache) {
  if (cache.has(geometry)) return cache.get(geometry);
  const attributes = geometry.attributes;
  const extra = Object.entries(attributes)
    .filter(([key]) => !['position', 'normal', 'uv'].includes(key))
    .map(([key, a]) => [key, a, a.version]);
  const proof = {
    geometry,
    index: geometry.index,
    indexVersion: geometry.index?.version,
    position: attributes.position,
    pv: attributes.position.version,
    normal: attributes.normal,
    nv: attributes.normal?.version,
    uv: attributes.uv,
    uvv: attributes.uv?.version,
    extra,
    tick: -1,
    valid: false,
  };
  cache.set(geometry, proof);
  return proof;
}

function geometryMatches(proof, tick) {
  if (proof.tick === tick) return proof.valid;
  proof.tick = tick;
  const { geometry: g } = proof,
    a = g.attributes;
  proof.valid =
    g.index === proof.index &&
    g.index?.version === proof.indexVersion &&
    !g.drawRange.start &&
    g.drawRange.count === Infinity &&
    a.position === proof.position &&
    a.position.version === proof.pv &&
    a.normal === proof.normal &&
    a.normal?.version === proof.nv &&
    a.uv === proof.uv &&
    a.uv?.version === proof.uvv;
  if (proof.valid)
    for (const entry of proof.extra)
      if (a[entry[0]] !== entry[1] || entry[1].version !== entry[2]) {
        proof.valid = false;
        break;
      }
  return proof.valid;
}

function parentProof(node, root, cache) {
  if (node === root) return null;
  if (cache.has(node)) return cache.get(node);
  const state = { node, parent: node.parent, above: parentProof(node.parent, root, cache), tick: -1, visible: false };
  cache.set(node, state);
  return state;
}

function parentVisible(state, tick) {
  if (!state) return true;
  if (state.tick !== tick) {
    state.tick = tick;
    state.visible = state.node.visible && state.node.parent === state.parent && parentVisible(state.above, tick);
  }
  return state.visible;
}

function findFullBatchGroups(THREE, root, excluded, materialCache) {
  const groups = new Map(),
    center = new THREE.Vector3();
  const inverse = root.matrixWorld.clone().invert();
  const reflection = new THREE.Matrix4().makeScale(-1, 1, 1);
  const geometryCache = new WeakMap(),
    parents = new WeakMap();
  function visit(mesh) {
    if (!mesh.visible || excluded.has(mesh) || (mesh.isGroup && mesh.renderOrder !== 0)) return;
    for (const child of mesh.children) visit(child);
    if (!fullBatchCandidate(THREE, mesh)) return;
    const relative = inverse.clone().multiply(mesh.matrixWorld);
    const determinant = relative.determinant();
    if (!Number.isFinite(determinant) || determinant === 0) return;
    const mirrored = determinant < 0;
    const g = mesh.geometry;
    if (!g.boundingBox) g.computeBoundingBox();
    g.boundingBox.getCenter(center).applyMatrix4(relative);
    const layout = Object.entries(g.attributes)
      .map(([k, a]) => k + a.itemSize)
      .sort()
      .join(',');
    const tint = !g.attributes.color && batchMaterialData(mesh.material, materialCache);
    const key = [
      mesh.isLine ? 'line' : 'mesh',
      mirrored,
      tint?.key || mesh.material.uuid,
      mesh.castShadow,
      mesh.receiveShadow,
      mesh.layers.mask,
      mesh.renderOrder,
      Math.floor(center.x / 24),
      Math.floor(center.y / 24),
      Math.floor(center.z / 16),
      layout,
    ].join('|');
    if (!groups.has(key)) groups.set(key, []);
    const diameter = g.boundingBox.clone().applyMatrix4(mesh.matrixWorld).getSize(new THREE.Vector3()).length();
    groups.get(key).push({
      mesh,
      tint,
      diameter,
      material: mesh.material,
      // Keep the reflection on the draw object so Three.js applies the original front-face winding.
      relative: mirrored ? relative.premultiply(reflection) : relative,
      mirrored,
      world: mesh.matrixWorld.clone(),
      geometry: g,
      geometryProof: geometryProof(g, geometryCache),
      parent: mesh.parent,
      parentProof: parentProof(mesh.parent, root, parents),
    });
  }
  for (const child of root.children) visit(child);
  return groups.values();
}

function tintedGeometry(THREE, mesh, surface) {
  const source = mesh.geometry,
    geometry = new THREE.BufferGeometry();
  for (const [name, attribute] of Object.entries(source.attributes)) geometry.setAttribute(name, attribute);
  geometry.setIndex(source.index);
  const rgb = mesh.material.color,
    count = source.attributes.position.count,
    colors = new Float32Array(count * 3);
  for (let i = 0; i < colors.length; i += 3) {
    colors[i] = rgb.r;
    colors[i + 1] = rgb.g;
    colors[i + 2] = rgb.b;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  if (surface) {
    const values = new Float32Array(count * 2);
    for (let i = 0; i < values.length; i += 2) {
      values[i] = mesh.material.roughness;
      values[i + 1] = mesh.material.metalness;
    }
    geometry.setAttribute('batchSurface', new THREE.BufferAttribute(values, 2));
  }
  return geometry;
}

function useSurfaceAttribute(material) {
  material.roughness = 1;
  material.metalness = 1;
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'attribute vec2 batchSurface; varying vec2 surfaceFactors;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n surfaceFactors = batchSurface;');
    shader.fragmentShader =
      'varying vec2 surfaceFactors;\n' +
      shader.fragmentShader
        .replace(
          '#include <roughnessmap_fragment>',
          '#include <roughnessmap_fragment>\n roughnessFactor *= surfaceFactors.x;',
        )
        .replace(
          '#include <metalnessmap_fragment>',
          '#include <metalnessmap_fragment>\n metalnessFactor *= surfaceFactors.y;',
        );
  };
}

function makeLineBatch(THREE, members, material, mixed) {
  const positions = [],
    colors = [],
    point = new THREE.Vector3();
  for (const { mesh, relative } of members) {
    const geometry = mesh.geometry,
      index = geometry.index,
      pos = geometry.attributes.position,
      count = index?.count ?? pos.count;
    function vertex(i) {
      point.fromBufferAttribute(pos, index?.getX(i) ?? i).applyMatrix4(relative);
      positions.push(point.x, point.y, point.z);
      if (mixed) colors.push(mesh.material.color.r, mesh.material.color.g, mesh.material.color.b);
    }
    for (let i = 0; i + 1 < count; i += mesh.isLineSegments ? 2 : 1) {
      vertex(i);
      vertex(i + 1);
    }
    if (mesh.isLineLoop && count > 1) {
      vertex(count - 1);
      vertex(0);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  if (mixed) geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const line = new THREE.LineSegments(geometry, material),
    first = members[0].mesh;
  line.castShadow = first.castShadow;
  line.receiveShadow = first.receiveShadow;
  line.layers.mask = first.layers.mask;
  line.renderOrder = first.renderOrder;
  return line;
}

function prepareFullBatches(THREE, root, excluded, mergeSiblings, materialCache) {
  const wrapper = new THREE.Group(),
    batches = [];
  wrapper.matrixAutoUpdate = false;
  for (const members of findFullBatchGroups(THREE, root, excluded, materialCache)) {
    if (members.length < 2) continue;
    const scratch = new THREE.Group();
    const mixed = members.some((m) => m.material !== members[0].material);
    const material = mixed ? members[0].material.clone() : members[0].material;
    if (mixed) {
      material.color.setRGB(1, 1, 1);
      material.vertexColors = true;
    }
    const surface =
      mixed &&
      members.some((m) => m.material.roughness !== material.roughness || m.material.metalness !== material.metalness);
    if (surface) useSurfaceAttribute(material);
    let batch;
    if (members[0].mesh.isLine) batch = makeLineBatch(THREE, members, material, mixed);
    else {
      const copies = members.map(({ mesh, relative }) => {
        const clone = new THREE.Mesh(mixed ? tintedGeometry(THREE, mesh, surface) : mesh.geometry, material);
        clone.matrixAutoUpdate = false;
        clone.matrix.copy(relative);
        clone.castShadow = mesh.castShadow;
        clone.receiveShadow = mesh.receiveShadow;
        clone.layers.mask = mesh.layers.mask;
        clone.renderOrder = mesh.renderOrder;
        return clone;
      });
      mergeSiblings(THREE, scratch, copies, '');
      batch = scratch.children[0];
    }
    batch.matrixAutoUpdate = false;
    if (members[0].mirrored) batch.matrix.makeScale(-1, 1, 1);
    batch.raycast = () => {};
    batch.visible = false;
    wrapper.add(batch);
    let length = 0;
    for (const record of members) {
      const n = record.geometry.index?.count ?? record.geometry.attributes.position.count;
      record.length = record.mesh.isLine
        ? record.mesh.isLineSegments
          ? n - (n % 2)
          : 2 * (n - 1 + Number(Boolean(record.mesh.isLineLoop)))
        : n;
      record.start = length;
      record.draw = true;
      length += record.length;
    }
    batches.push({ members, batch, mixed, originalIndex: batch.geometry.index });
  }
  return { root, wrapper, batches };
}

function batchStillMatches(record, batch, tick) {
  const { mesh, geometry } = record;
  if (
    !mesh.visible ||
    mesh.material !== record.material ||
    mesh.material.transparent ||
    mesh.material.wireframe ||
    mesh.geometry !== geometry ||
    !mesh.matrixWorld.equals(record.world) ||
    mesh.layers.mask !== batch.layers.mask ||
    mesh.castShadow !== batch.castShadow ||
    mesh.receiveShadow !== batch.receiveShadow ||
    mesh.renderOrder !== batch.renderOrder
  )
    return false;
  return (
    mesh.parent === record.parent && parentVisible(record.parentProof, tick) && geometryMatches(record.geometryProof, tick)
  );
}

function compactBatch(THREE, entry, count) {
  const { geometry } = entry.batch;
  if (count === entry.members.length) {
    geometry.setIndex(entry.originalIndex);
    geometry.setDrawRange(0, Infinity);
    return;
  }
  if (!count) return;
  const n = entry.originalIndex?.count ?? geometry.attributes.position.count;
  if (!entry.compact) {
    const Type = geometry.attributes.position.count > 65535 ? Uint32Array : Uint16Array;
    entry.compact = new THREE.BufferAttribute(new Type(n), 1).setUsage(THREE.DynamicDrawUsage);
  }
  let end = 0;
  const destination = entry.compact.array;
  for (const record of entry.members)
    if (record.draw) {
      if (entry.originalIndex)
        destination.set(entry.originalIndex.array.subarray(record.start, record.start + record.length), end);
      else for (let j = 0; j < record.length; j++) destination[end + j] = record.start + j;
      end += record.length;
    }
  entry.compact.clearUpdateRanges();
  entry.compact.addUpdateRange(0, end);
  entry.compact.needsUpdate = true;
  geometry.setIndex(entry.compact);
  geometry.setDrawRange(0, end);
}

function activateBatch(THREE, entry, tick, pixel, hidden, visibility) {
  let count = 0,
    changed = false;
  for (const record of entry.members) {
    const matches = (!entry.mixed || materialMatches(record.tint, tick)) && batchStillMatches(record, entry.batch, tick);
    if (matches) {
      record.mesh.visible = false;
      hidden.push(record.mesh);
    }
    const draw = matches && record.diameter >= pixel && !visibility?.hidden(record);
    if (draw !== record.draw) changed = true;
    record.draw = draw;
    if (draw) count++;
  }
  if (changed) compactBatch(THREE, entry, count);
  entry.batch.visible = count > 0;
}

// Originals stay in the authoring graph and supply picking, measurement, animation and intercom views.
// A moving or switched part retains its own draw alongside the other compatible leaves.
export function createFullRenderBatches(THREE, scene, mergeSiblings, visibility = null) {
  const cache = new Map(),
    activeRoots = [],
    hidden = [];
  const materialCache = new WeakMap(),
    empty = new Set();
  const lastView = new THREE.Matrix4();
  let tick = 0,
    lastZoom = 0,
    settleTimer = 0,
    moving = false;
  function motionPixel(camera, height, redraw) {
    if (!camera?.isOrthographicCamera || !height || !redraw) return 0;
    camera.updateWorldMatrix(true, false);
    if (lastZoom && (!lastView.equals(camera.matrixWorld) || camera.zoom !== lastZoom)) {
      moving = true;
      clearTimeout(settleTimer);
      settleTimer = setTimeout(() => {
        moving = false;
        redraw();
      }, 110);
    }
    lastView.copy(camera.matrixWorld);
    lastZoom = camera.zoom;
    return moving ? (camera.top - camera.bottom) / (camera.zoom * height) : 0;
  }
  return {
    prepare(homes, camera, height, redraw) {
      scene.updateMatrixWorld();
      tick++;
      const pixel = motionPixel(camera, height, redraw);
      const colorVisibility=height && visibility?.begin(camera,homes,pixel) ? visibility : null;
      for (const root of [...homes, scene]) {
        if (!root?.visible) continue;
        if (!cache.has(root)) {
          const excluded =
            root === scene
              ? new Set([
                  ...homes,
                  ...scene.children.filter(
                    (g) => g.name === 'Przyszła zabudowa' || g.name === 'map-overlay' || g.name.endsWith('-interior'),
                  ),
                ])
              : empty;
          cache.set(root, prepareFullBatches(THREE, root, excluded, mergeSiblings, materialCache));
        }
        const set = cache.get(root);
        colorVisibility?.mark(set,hidden);
        root.add(set.wrapper);
        set.wrapper.updateWorldMatrix(false, true, true);
        activeRoots.push(set);
        for (const entry of set.batches) activateBatch(THREE, entry, tick, pixel, hidden, colorVisibility);
      }
    },
    restore() {
      for (const mesh of hidden) mesh.visible = true;
      for (const { root, wrapper } of activeRoots) root.remove(wrapper);
      hidden.length = 0;
      activeRoots.length = 0;
    },
  };
}
