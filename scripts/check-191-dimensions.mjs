import assert from 'node:assert/strict';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

import { house, load, neighbors, read, section, THREE } from './model-191-fixture.mjs';

const registry = JSON.parse(await read('../trzy-domy-3d/model-dimensions.json'));
const parcel = neighbors.parcels['191'].coordinates[0];
const { addFelicje191Model, FELICJE_191_SPEC } = await load(await read('../trzy-domy-3d/felicje-191.js'));
const { addFelicjeAdaptacja191Model, FELICJE_ADAPTACJA_191_SPEC } = await load(await read('../trzy-domy-3d/felicje-adaptacja-191.js'));
const { addStodola191Interior } = await load(await read('../trzy-domy-3d/stodola-191.js'));
const { addStodola2191Interior, buildHouse191Stodola2 } = await load(await read('../trzy-domy-3d/stodola2-191.js'));
const { roofWindowOpenings, cutRoofGeometry } = await load(await read('../src/model/roof-windows.js'));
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
  const selected = [];
  class Option { constructor(_label, value) { this.value = value; } }
  const choose191Design = { append: (...options) => selected.push(...options.map(option => option.value)) };
  runInNewContext(section('choose191Design.append(', 'enterInterior191Button.before('), { Option, choose191Design });
  assert.deepEqual(selected.sort(), ['felicje', 'felicje-adaptacja', 'stodola', 'stodola2']);
  assert.deepEqual(registry.parcel191Designs.map(r => r.id).sort(), selected);
});

for (const [id, addModel, spec] of [
  ['felicje', addFelicje191Model, FELICJE_191_SPEC],
  ['felicje-adaptacja', addFelicjeAdaptacja191Model, FELICJE_ADAPTACJA_191_SPEC],
]) {
  test(`published /191 dimensions agree with the rendered ${id} shell`, () => {
    const scene = new THREE.Group();
    const model = addModel({ THREE, scene, house: neighbors.houses.find(h => h.parcel === '191') });
    const measured = measureMeshes(model.shellGroup, m => m.userData.kind === 'wall');
    checkRecord(id, { width: spec.widthM, depth: spec.depthM }, measured);
  });
}

const buildStodola = runInNewContext(section('function buildHouse191Stodola', 'const model191=') + '\nbuildHouse191Stodola');
const firstHouse = buildStodola(house, neighbors);
const fitGarage = runInNewContext(section('function fitGarage191(', 'const [stodola191InteriorData,') + '\nfitGarage191', { addIconGarage });

for (const [id, file, placed, addInterior] of [
  ['stodola', 'stodola-191', firstHouse, addStodola191Interior],
  ['stodola2', 'stodola2-191', buildHouse191Stodola2(firstHouse), addStodola2191Interior],
]) {
  test(`published /191 dimensions agree with the rotated ${id} roof and finished walls`, async () => {
    const data = JSON.parse(await read(`../trzy-domy-3d/${file}-data.json`));
    const openings = roofWindowOpenings({ ...house, metadata: placed.metadata }, { houses: [] });
    const model = addInterior({ THREE, scene: new THREE.Scene(), house: placed, data, parcel: '191',
      joinStory: joinIconStorySurfaces, fitGarage, includeOutdoorEquipment: false, includeSiteEquipment: false,
      facadeColor: '#c8b28d', garageDoorAutoOpen: true,
      cutRoof: (geometry, matrix) => cutRoofGeometry(THREE, geometry, openings, matrix) });
    const facades = new Set(data.facades.map(f => f.id));
    const measured = measureMeshes(model.group, m => facades.has(m.name) || m.name.endsWith('-gable') ||
      /^upper-(main-side|front-wing|rear-wing|garage-side|terrace-side)$/.test(m.name));
    const roofZ = placed.meshes.filter(m => m.kind === 'roof').flatMap(m => m.vertices.map(v => v[2]));
    measured.maxZ = Math.max(measured.maxZ, ...roofZ);
    const { width, depth } = placed.metadata.dimensions;
    checkRecord(id, { width, depth }, measured);
  });
}
