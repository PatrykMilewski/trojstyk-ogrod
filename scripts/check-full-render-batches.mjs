import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const read = (file) => readFile(new URL(file, import.meta.url), 'utf8');
const load = (source) => import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
const html = await read('../trzy-domy-3d/standalone.html');
const imports = JSON.parse(html.split('<script type="importmap">')[1].split('</script>')[0]).imports;
const THREE = await load(
  Buffer.from(imports.three.split(',')[1], 'base64')
    .toString('utf8')
    .replaceAll("'three/core'", "'" + imports['three/core'] + "'"),
);
const source = await read('../src/model/full-render-batches.js');
const { createFullRenderBatches } = await load(source);
const { mergeStaticSiblings } = await load(
  (await read('../src/model/static-detail-batches.js')) + '\nexport {mergeStaticSiblings};',
);

function fixture() {
  const scene = new THREE.Scene(),
    root = new THREE.Group(),
    room = new THREE.Group();
  root.position.set(12, -9, 3);
  root.rotation.z = 0.73;
  room.position.set(1, 0.7, 0.4);
  root.add(room);
  scene.add(root);
  const meshes = ['#204433', '#774533', '#465162'].map((color, i) => {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(),
      new THREE.MeshStandardMaterial({ color, roughness: 0.3 + i * 0.2, metalness: i * 0.1 }),
    );
    mesh.position.set(1 + i * 0.12, 1, 0.2);
    mesh.castShadow = true;
    room.add(mesh);
    return mesh;
  });
  const batches = createFullRenderBatches(THREE, scene, mergeStaticSiblings);
  return { scene, root, room, meshes, batches };
}

test('standalone page embeds the same full-render batch module', () => {
  assert.ok(html.includes(source.replace('export function ', 'function ')));
});

test('main-render batches preserve nonidentity world coordinates for the image and shadows', () => {
  const { scene, root, meshes, batches } = fixture();
  scene.updateMatrixWorld();
  const vertex = new THREE.Vector3();
  const expectations = meshes.map((mesh) =>
    vertex.fromBufferAttribute(mesh.geometry.attributes.position, 0).applyMatrix4(mesh.matrixWorld).clone(),
  );
  batches.prepare([root]);
  // The actual render disables the redundant scene traversal. Proxy matrices must already be correct here.
  const batch = root.children.at(-1).children.find((o) => o.visible);
  assert.ok(batch.castShadow && meshes.every((o) => !o.visible));
  let offset = 0;
  for (const [i, mesh] of meshes.entries()) {
    vertex.fromBufferAttribute(batch.geometry.attributes.position, offset).applyMatrix4(batch.matrixWorld);
    assert.ok(vertex.distanceTo(expectations[i]) < 1e-5);
    assert.ok(Math.abs(batch.geometry.attributes.batchSurface.getX(offset) - mesh.material.roughness) < 1e-6);
    offset += mesh.geometry.attributes.position.count;
  }
  batches.restore();
  assert.equal(root.children.length, 1);
  assert.ok(meshes.every((o) => o.visible));
});

test('animated transforms, changed colors, missing parents and instance geometry remain authored', () => {
  const { scene, root, room, meshes, batches } = fixture();
  const instances = new THREE.InstancedMesh(meshes[0].geometry, meshes[0].material, 12);
  scene.add(instances);
  batches.prepare([root]);
  batches.restore();
  meshes[0].position.x += 1;
  batches.prepare([root]);
  assert.ok(meshes[0].visible && !meshes[1].visible && !meshes[2].visible);
  assert.ok(instances.visible);
  assert.equal(instances.count, 12);
  batches.restore();
  meshes[0].position.x -= 1;
  meshes[1].material.color.set('#aa1132');
  batches.prepare([root]);
  assert.ok(meshes[1].visible && !meshes[2].visible);
  batches.restore();
  room.remove(meshes[1]);
  batches.prepare([root]);
  assert.ok(meshes[1].visible && !meshes[2].visible);
  batches.restore();
  const later = fixture().root;
  scene.add(later);
  batches.prepare([later]);
  assert.ok(later.children.at(-1).children.some((o) => o.visible));
  batches.restore();
});

test('subpixel parts return at rest and remain present for a shadow refresh', async () => {
  const { root, meshes, batches } = fixture();
  const camera = new THREE.OrthographicCamera(-50, 50, 100, -100, 0.1, 1000);
  camera.zoom = 0.5;
  let settled;
  const redraw = new Promise((resolve) => {
    settled = resolve;
  });
  const hasVisibleBatch = () => root.children.at(-1).children.some((batch) => batch.visible);
  batches.prepare([root], camera, 100, settled);
  assert.ok(hasVisibleBatch());
  batches.restore();
  camera.position.x = 2;
  batches.prepare([root], camera, 100, settled);
  assert.equal(hasVisibleBatch(), false);
  assert.ok(meshes.every((m) => !m.visible));
  batches.restore();
  batches.prepare([root], camera, 0, settled);
  assert.ok(hasVisibleBatch());
  batches.restore();
  await redraw;
  batches.prepare([root], camera, 100, settled);
  assert.ok(hasVisibleBatch());
  batches.restore();
  assert.ok(meshes.every((m) => m.visible));
});

test('mirrored parts keep their world positions, face winding and normals on a reflected batch', () => {
  const {scene, root, room, meshes, batches} = fixture();
  room.scale.set(-1.5, 1, .9);
  scene.updateMatrixWorld(true);
  batches.prepare([root]);
  const batch = root.children.at(-1).children.find(o => o.visible);
  assert(batch.matrixWorld.determinant() < 0);
  let offset = 0;
  for (const mesh of meshes) {
    assert(!mesh.visible);
    for (const attr of ['position','normal']) {
      const expected = new THREE.Vector3().fromBufferAttribute(mesh.geometry.attributes[attr],0);
      const actual = new THREE.Vector3().fromBufferAttribute(batch.geometry.attributes[attr],offset);
      if (attr === 'position') {
        expected.applyMatrix4(mesh.matrixWorld); actual.applyMatrix4(batch.matrixWorld);
      } else {
        expected.applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld));
        actual.applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(batch.matrixWorld));
      }
      assert(expected.distanceTo(actual) < 1e-5, attr);
    }
    offset += mesh.geometry.attributes.position.count;
  }
  batches.restore();
  assert(meshes.every(m => m.visible));
});
