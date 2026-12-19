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

function offlineViewer191() {
  const garage = new THREE.Group(), driveway = new THREE.Group();
  const firstInterior = new THREE.Group(), secondInterior = new THREE.Group();
  const neighbors = {
    cars: [{ id: 'car-191-0', position: [1, 2, 0], angleRad: .25 }],
    surfaces: [{ parcel: '191', kind: 'driveway', z: .045 }],
  };
  const frame = { toWorld: (x, y) => [x, y], zG: .15, V: [0, 1] };
  const fixture = {
    THREE, model191:{}, createFelicje191Frame:()=>frame, location: { protocol: 'file:' }, garage191TeslaGroup: garage, driveway191YarisGroup: driveway,
    interior191Stodola: { group: firstInterior }, interior191Stodola2: { group: secondInterior },
    neighbors, interior191Felicje: { frame }, stodola191: { metadata: { originX: 10 } },
    stodola2191: { metadata: { originX: 20 } }, iconPlanPoint: (meta, x, y, z) => [meta.originX + x, y, z],
  };
  const setup = new Function(...Object.keys(fixture),
    section('function createCarContext(', 'function addCars(') +
    section('const stodolaFurniturePlacements=', 'function replaceStodolaFurnitureObstacles(') +
    section('const detailLoader191=', 'choose191Design.append(') + `
    return { detailLoader191, variants: [
      [ensureStodolaFurniture, furnitureGroup191, stodolaFurniturePlacements],
      [ensureStodola2Furniture, furnitureGroup191Stodola2, stodola2FurniturePlacements],
    ] };
  `);
  const state = setup(...Object.values(fixture));
  assert.equal(state.detailLoader191, null);
  return { garage, driveway, firstInterior, secondInterior, variants: state.variants };
}

test('standalone Tesla and Yaris have visible fallbacks and separate parking poses for both Stodoła layouts', () => {
  const { garage, driveway } = offlineViewer191();
  for (const [group, original, first, second] of [
    [garage, [12.20, 14.25, .15], [12.35, 3.55, .008], [22.40, 3.55, .008]],
    [driveway, [1, 2, .045], [14.73, 3.55, .008], [25.05, 3.55, .008]],
  ]) {
    assert.equal(group.children.length, 1);
    const car = group.children[0];
    assert.ok(!new THREE.Box3().setFromObject(car).isEmpty());
    assert.deepEqual(car.position.toArray(), original);
    assert.deepEqual(car.userData.stodolaPose.pos, first);
    assert.deepEqual(car.userData.stodola2Pose.pos, second);
  }
});

test('each standalone Stodoła populates its own offline furniture once', () => {
  const { firstInterior, secondInterior, variants } = offlineViewer191();
  const parents = [firstInterior, secondInterior];
  const prefixes = ['stodola-191-', 'stodola2-191-'];
  for (const [index, [populate, group, placements]] of variants.entries()) {
    if(index===1)assert.equal(group.parent, parents[index]);
    assert.equal(group.children.length, 0);
    populate();
    assert.equal(group.parent, parents[index]);
    populate();
    assert.equal(placements.length, index === 0 ? 25 : 12);
    assert.equal(group.children.length, placements.length);
    assert.equal(new Set(group.children.map(child => child.name)).size, placements.length);
    for (const { id, position, yaw } of placements) {
      const pivot = group.getObjectByName(prefixes[index] + id);
      assert.deepEqual(pivot.position.toArray(), position);
      assert.equal(pivot.rotation.z, yaw);
      assert.ok(!new THREE.Box3().setFromObject(pivot).isEmpty(), prefixes[index] + id);
    }
  }
});

test('detailed /191 downloads unlock once for a nearby close-up or a walk', () => {
  function loader() {
    return new Function(`
      let calls = 0, startDetailLoader191 = () => calls++;
      ${section('function requestNearbyDetails191(', 'function fitModel191(')}
      return { approach: requestNearbyDetails191, calls: () => calls };
    `)();
  }
  const center = [18, 30], target = { x: 18, y: 30 };
  const orbit = { isOrthographicCamera: true, top: 50, bottom: -50, zoom: 1 };
  const detail = loader();
  detail.approach(orbit, target, center);
  orbit.zoom = 4;
  detail.approach(orbit, { x: 80, y: 30 }, center);
  assert.equal(detail.calls(), 0);
  detail.approach(orbit, target, center);
  detail.approach(orbit, target, center);
  assert.equal(detail.calls(), 1);
  const walk = loader();
  walk.approach({ position: { x: 80, y: 30 } }, target, center);
  assert.equal(walk.calls(), 0);
  walk.approach({ position: target }, target, center);
  assert.equal(walk.calls(), 1);
});

test('procedural finishes sample on first pixel access and retain writable, shared image data', () => {
  const make = new Function(section('function iconFinishTexture(', 'function iconMoodWallPanel(') + 'return iconFinishTexture;')();
  let samples = 0;
  const sample = (u, v) => { samples++; return [u * 255, v * 255, 512]; };
  const texture = make(THREE, 'Test oak', 2, 1, .6, sample).map;
  const clone = texture.clone();
  assert.equal(samples, 0);
  assert.deepEqual([...clone.image.data], [64, 128, 255, 255, 191, 128, 255, 255]);
  assert.equal(texture.image.data, clone.image.data);
  assert.equal(samples, 2);

  const override = make(THREE, 'Test grain', 2, 1, .6, sample).map;
  override.image.data = texture.image.data;
  assert.equal(override.image.data, texture.image.data);
  assert.equal(samples, 2);

  make(THREE, 'Test relief', 2, 1, .6, sample, undefined, true);
  assert.equal(samples, 4);
});
