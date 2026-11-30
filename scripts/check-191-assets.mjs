import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import { section, THREE } from './model-191-fixture.mjs';

function checkSize(actual, expected) {
  actual.toArray().forEach((value, i) => assert.ok(Math.abs(value - expected[i]) < 1e-5, `${value} versus ${expected[i]}`));
}

test('non-uniform furniture dimensions are applied in the Z-up frame', async () => {
  const fit = new Function('THREE', section('function fitModel191(', 'const carContext191=') + 'return fitModel191;')(THREE);
  const table = JSON.parse(await readFile(new URL('../trzy-domy-3d/models/furniture/modern_coffee_table_01/modern_coffee_table_01_1k.gltf', import.meta.url)));
  const raw = table.accessors[table.meshes[0].primitives[0].attributes.POSITION];
  const extent = raw.max.map((value, i) => value - raw.min[i]);
  const model = new THREE.Group();
  model.add(new THREE.Mesh(new THREE.BoxGeometry(...extent)));
  const expected = [.82, 1.25, .38];
  const bounds = new THREE.Box3().setFromObject(fit(model, expected));
  checkSize(bounds.getSize(new THREE.Vector3()), expected);
  assert.ok(Math.abs(bounds.min.z) < 1e-5);
  assert.ok(Math.abs(bounds.getCenter(new THREE.Vector3()).x) < 1e-5);
});

test('standalone file displays both cars and all Stodoła furniture without a loader', () => {
  const garage = new THREE.Group(), driveway = new THREE.Group(), interior = new THREE.Group();
  const neighbors = {
    cars: [{ id: 'car-191-0', position: [1, 2, 0], angleRad: .25 }],
    surfaces: [{ parcel: '191', kind: 'driveway', z: .045 }],
  };
  const setup = new Function('THREE', 'location', 'garage191TeslaGroup', 'driveway191YarisGroup', 'interior191Stodola',
    'neighbors', 'interior191Felicje', 'stodola191', 'iconPlanPoint', 'yaris191StodolaPose',
    section('function createCarContext(', 'function addCars(') +
    section('const stodolaFurniturePlacements=', '\n];') + '\n];\n' +
    section('const detailLoader191=', 'choose191Design.append(') +
    'return {ensureStodolaFurniture,furnitureGroup191,detailLoader191,stodolaFurniturePlacements};');
  const frame = { toWorld: (x, y) => [x, y], zG: .15, V: [0, 1] };
  const state = setup(THREE, { protocol: 'file:' }, garage, driveway, { group: interior }, neighbors,
    { frame }, { metadata: {} }, (_, x, y, z) => [x, y, z], { pos: [9, 6, .045], angle: .5 });

  assert.equal(state.detailLoader191, null);
  for (const car of [garage, driveway]) {
    assert.equal(car.children.length, 1);
    assert.ok(!new THREE.Box3().setFromObject(car).isEmpty());
    assert.ok(car.children[0].userData.stodolaPose);
  }
  assert.deepEqual(driveway.children[0].position.toArray(), [1, 2, .045]);
  assert.equal(state.furnitureGroup191.children.length, 0);
  state.ensureStodolaFurniture();
  state.ensureStodolaFurniture();
  const placements = state.stodolaFurniturePlacements;
  assert.equal(placements.length, 16);
  assert.equal(state.furnitureGroup191.children.length, placements.length);
  for (const { id, position } of placements) {
    const pivot = state.furnitureGroup191.getObjectByName('stodola-191-' + id);
    assert.deepEqual(pivot.position.toArray(), position);
    assert.ok(!new THREE.Box3().setFromObject(pivot).isEmpty(), id);
  }
});
