import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

async function load(path) {
  const data = await readFile(new URL(path, import.meta.url));
  return import('data:text/javascript;base64,' + data.toString('base64'));
}
const THREE = await load('../trzy-domy-3d/full-assets/three-core.js');
const { batchStaticDetails } = await load('../src/model/static-detail-batches.js');

function merge(meshes) {
  const group = new THREE.Group();
  group.add(...meshes);
  batchStaticDetails(THREE, [group]);
  assert.equal(group.children.length, 1);
  return group.children[0].geometry;
}

test('destination buffers match native transforms, preserve winding and leave shared source data intact', () => {
  const material = new THREE.MeshStandardMaterial(), indexed = new THREE.BoxGeometry();
  indexed.computeTangents();
  const custom = Float32Array.from({ length: indexed.attributes.position.count * 2 }, (_, i) => i / 7);
  indexed.setAttribute('detail', new THREE.BufferAttribute(custom, 2));
  const meshes = [indexed, indexed.toNonIndexed(), indexed].map(geometry => new THREE.Mesh(geometry, material));
  meshes[0].scale.set(-1.5, 2, .4);
  meshes[1].position.set(7, -3, 5);
  meshes[1].rotation.set(.23, -.42, .61);
  meshes[2].matrixAutoUpdate = false;
  meshes[2].matrix.makeShear(.2, -.3, .1, .4, .5, .15);
  const originals = meshes.map(mesh => mesh.geometry.clone());
  const transformed = meshes.map(mesh => {
    if (mesh.matrixAutoUpdate) mesh.updateMatrix();
    return mesh.geometry.clone().applyMatrix4(mesh.matrix);
  });
  const result = merge(meshes), expectedIndices = [];
  let offset = 0;
  for (const [i, source] of transformed.entries()) {
    const count = source.attributes.position.count;
    for (const [key, attribute] of Object.entries(source.attributes)) {
      const start = offset * attribute.itemSize;
      assert.deepEqual(result.attributes[key].array.subarray(start, start + attribute.array.length), attribute.array, key);
      assert.deepEqual(meshes[i].geometry.attributes[key].array, originals[i].attributes[key].array, key);
    }
    for (let j = 0; j < (source.index?.count ?? count); j++) expectedIndices.push(offset + (source.index?.getX(j) ?? j));
    offset += count;
  }
  assert.deepEqual([...result.index.array], expectedIndices);
});

test('merged indices use the same primitive-restart threshold as Three.js even with unused vertices', () => {
  const material = new THREE.MeshStandardMaterial();
  for (const [vertices, expected] of [[65534, Uint16Array], [65535, Uint32Array]]) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(vertices * 3), 3));
    geometry.setIndex([0, 0, 0]);
    const tail = new THREE.BufferGeometry();
    tail.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
    tail.setIndex([0, 0, 0]);
    const output = merge([new THREE.Mesh(geometry, material), new THREE.Mesh(tail, material)]);
    assert.equal(output.index.array.constructor, expected);
    assert.deepEqual([...output.index.array], [0, 0, 0, vertices, vertices, vertices]);
  }
});
