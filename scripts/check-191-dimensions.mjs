import assert from 'node:assert/strict';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

import { house, load, neighbors, read, section, THREE } from './model-191-fixture.mjs';

const registry = JSON.parse(await read('../trzy-domy-3d/model-dimensions.json'));
const parcel = neighbors.parcels['191'].coordinates[0];
const { addFelicje4Model, FELICJE4_SPEC } = await load(await read('../src/model/felicje4.js'));
const { addIconInterior } = await load(await read('../src/model/interior.js'));
const { joinIconStorySurfaces } = await load(await read('../src/model/story-joints.js'));
const { addIconGarage } = await load(await read('../src/model/icon-garage.js'));

function measureMeshes(group, isWall) {
  let maxZ = -Infinity;
  const wallVertices = [];
  const vertex = new THREE.Vector3();
  group.updateMatrixWorld(true);
  group.traverseVisible(mesh => {
    const pos = mesh.geometry?.attributes.position;
    if (!pos) return;
    const wall = isWall(mesh);
    for (let i = 0; i < pos.count; i++) {
      vertex.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
      maxZ = Math.max(maxZ, vertex.z);
      if (wall) wallVertices.push([vertex.x, vertex.y]);
    }
  });
  assert.ok(wallVertices.length);
  return { maxZ, wallVertices };
}

function distanceToEdge([x, y], edge) {
  const [ax, ay] = parcel[edge], [bx, by] = parcel[edge + 1];
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(x - ax - t * dx, y - ay - t * dy);
}

function checkRecord(id, envelope, { maxZ, wallVertices }) {
  const record = registry.parcel191Designs.find(r => r.id === id);
  assert.ok(record?.name && record?.source, id);
  assert.deepEqual(record.catalogueEnvelopeM, envelope, id);
  const matches = (actual, expected, label) => assert.ok(Math.abs(actual - expected) < 0.00501,
    `${id}: ${label} model ${actual} m, registry ${expected} m`);
  matches(maxZ, record.modelMaxZM, 'max Z');
  for (const [side, edges] of Object.entries({ southeast: [2, 3], northwest: [5], road: [4] })) {
    const minimum = wallVertices.reduce((min, point) =>
      Math.min(min, ...edges.map(edge => distanceToEdge(point, edge))), Infinity);
    matches(minimum, record.wallSetbacksM[side], side);
  }
}

test('the registry identifies each selectable /191 design once', () => {
  assert.deepEqual(registry.parcel191Designs.map(r => r.id).sort(), ['felicje', 'felicje-adaptacja', 'stodola']);
});

for (const [id, variant] of [['felicje', 'catalogue'], ['felicje-adaptacja', 'stodola-adapt']]) {
  test(`published /191 dimensions agree with the rendered ${id} shell`, () => {
    const scene = new THREE.Group();
    const model = addFelicje4Model({ THREE, scene, house: neighbors.houses.find(h => h.parcel === '191'), variant });
    const measured = measureMeshes(model.shellGroup, m => m.userData.kind === 'wall');
    checkRecord(id, { width: FELICJE4_SPEC.widthM, depth: FELICJE4_SPEC.depthM }, measured);
  });
}

test('published /191 dimensions agree with the rotated Stodoła roof and finished walls', async () => {
  const builder = 'function buildHouse191Stodola';
  const build = runInNewContext(section(builder, 'const model191=') + '\nbuildHouse191Stodola');
  const placed = build(house, neighbors);
  const data = JSON.parse(await read('../trzy-domy-3d/interior-data.json'));
  const model = addIconInterior({ THREE, scene: new THREE.Scene(), house: placed, data, parcel: '191',
    joinStory: joinIconStorySurfaces, fitGarage: addIconGarage, includeOutdoorEquipment: false, includeSiteEquipment: false });
  const facades = new Set(data.facades.map(f => f.id));
  const measured = measureMeshes(model.group, m => facades.has(m.name) || m.name.endsWith('-gable') ||
    /^upper-(main-side|front-wing|rear-wing|garage-side|terrace-side)$/.test(m.name));
  const roofZ = placed.meshes.filter(m => m.kind === 'roof').flatMap(m => m.vertices.map(v => v[2]));
  measured.maxZ = Math.max(measured.maxZ, ...roofZ);
  const { width, depth } = placed.metadata.dimensions;
  checkRecord('stodola', { width, depth }, measured);
});
