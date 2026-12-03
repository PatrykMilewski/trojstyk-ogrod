// Some authored wall and stair meshes use the same opaque finish on many separate face groups.
function usesDefaultGroupHooks(THREE, mesh) {
  return !mesh.customDepthMaterial && !mesh.customDistanceMaterial &&
    mesh.onBeforeRender === THREE.Object3D.prototype.onBeforeRender &&
    mesh.onAfterRender === THREE.Object3D.prototype.onAfterRender &&
    mesh.onBeforeShadow === THREE.Object3D.prototype.onBeforeShadow &&
    mesh.onAfterShadow === THREE.Object3D.prototype.onAfterShadow;
}

function compactMaterialGroups(THREE, mesh) {
  const source = mesh.geometry, materials = mesh.material;
  if (mesh.type !== 'Mesh' || source.isInstancedBufferGeometry || !Array.isArray(materials) || source.groups.length < 2 ||
      mesh.morphTargetInfluences || !usesDefaultGroupHooks(THREE, mesh)) return;
  const groups = source.groups.map(g => ({...g})), byMaterial = new Map();
  const count = source.index?.count ?? source.attributes.position.count;
  for (const g of groups) {
    if (!Number.isSafeInteger(g.start) || !Number.isSafeInteger(g.count) || g.start < 0 ||
        g.count < 0 || g.count % 3 || g.start + g.count > count) return;
    const m = materials[g.materialIndex];
    if (!m?.isMeshStandardMaterial || m.transparent || m.transmission || m.wireframe || m.stencilWrite ||
        m.onBeforeRender !== THREE.Material.prototype.onBeforeRender) return;
    if (!byMaterial.has(m)) byMaterial.set(m, []);
    byMaterial.get(m).push(g);
  }
  if (byMaterial.size === groups.length) return;
  const compact = new THREE.BufferGeometry(), indices = [];
  const originalIndex = source.index, version = originalIndex?.version;
  for (const spans of byMaterial.values()) {
    const start = indices.length;
    for (const {start, count} of spans) {
      for (let i = start; i < start + count; i++) indices.push(originalIndex ? originalIndex.getX(i) : i);
    }
    compact.addGroup(start, indices.length - start, spans[0].materialIndex);
  }
  compact.setIndex(indices);
  const originalMaterials = materials.slice();
  function valid() {
    return usesDefaultGroupHooks(THREE, mesh) && mesh.geometry === source && source.index === originalIndex && originalIndex?.version === version &&
      source.drawRange.start === 0 && source.drawRange.count === Infinity && source.groups.length === groups.length &&
      groups.every((g,i) => {
        const current = source.groups[i], m = mesh.material[g.materialIndex];
        return g.start === current.start && g.count === current.count && g.materialIndex === current.materialIndex &&
          m === originalMaterials[g.materialIndex] && m.onBeforeRender === THREE.Material.prototype.onBeforeRender &&
          !m.transparent && !m.transmission && !m.wireframe && !m.stencilWrite;
      });
  }
  return {mesh, source, compact, valid};
}

export function createMaterialGroupPass(THREE) {
  const known = new WeakSet(), records = [], changed = [];
  function register(root) {
    if (!root || known.has(root)) return;
    root.traverse(mesh => {
      if (known.has(mesh)) return;
      known.add(mesh);
      if (!Array.isArray(mesh.material)) return;
      const record = compactMaterialGroups(THREE, mesh);
      if (record) records.push(record);
    });
  }
  function prepare() {
    for (const record of records) {
      const {mesh, source, compact} = record;
      if (!mesh.visible || !Array.isArray(mesh.material) || !record.valid()) continue;
      compact.attributes = source.attributes;
      if (!source.boundingSphere) source.computeBoundingSphere();
      compact.boundingSphere = source.boundingSphere;
      compact.boundingBox = source.boundingBox;
      mesh.geometry = compact;
      changed.push(record);
    }
  }
  function restore() {
    for (const {mesh, source} of changed) mesh.geometry = source;
    changed.length = 0;
  }
  return {register, prepare, restore};
}
