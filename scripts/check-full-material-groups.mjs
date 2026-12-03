import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as THREE from '../trzy-domy-3d/full-assets/three-core.js';
import {createMaterialGroupPass} from '../src/model/full-material-groups.js';

function setup() {
  const scene = new THREE.Scene(), source = new THREE.BoxGeometry();
  const a = new THREE.MeshStandardMaterial(), b = new THREE.MeshStandardMaterial();
  const mesh = new THREE.Mesh(source, [a,b,a,b,a,b]);
  scene.add(mesh);
  const pass = createMaterialGroupPass(THREE);
  pass.register(scene);
  return {mesh,source,pass};
}

test('repeated opaque finishes draw once per material and preserve every oriented triangle', () => {
  const {mesh,source,pass} = setup();
  function triangles(geometry) {
    const faces = new Map();
    for (const {start,count,materialIndex} of geometry.groups) {
      const material = mesh.material[materialIndex];
      if (!faces.has(material)) faces.set(material, []);
      for (let i=start;i<start+count;i++) faces.get(material).push(geometry.index.getX(i));
    }
    return faces;
  }
  const expected = triangles(source);
  pass.prepare();
  assert.equal(mesh.geometry.groups.length, 2);
  assert.deepEqual(triangles(mesh.geometry), expected);
  pass.restore();
  assert.equal(mesh.geometry, source);
});

test('geometry or material edits fall back immediately to the authored draw groups', () => {
  for (const change of [
    (s,m) => { m.material[4] = new THREE.MeshStandardMaterial(); },
    (s,m) => { m.material[0].transparent = true; },
    (s,m) => { m.material[0].onBeforeRender = () => {}; },
    (s,m) => { m.onBeforeShadow = () => {}; },
    (s,m) => { m.customDepthMaterial = new THREE.MeshDepthMaterial(); },
    s => { s.groups[0].materialIndex = 1; },
    s => { s.index.needsUpdate = true; },
    s => { s.setDrawRange(6,12); },
  ]) {
    const {mesh,source,pass} = setup();
    change(source,mesh);
    pass.prepare();
    assert.equal(mesh.geometry, source);
    pass.restore();
  }
});

test('standalone includes the material grouping used by the hosted scene', async () => {
  const read = path => readFile(new URL(path, import.meta.url), 'utf8');
  const source = await read('../src/model/full-material-groups.js');
  const standalone = await read('../trzy-domy-3d/standalone.html');
  assert.ok(standalone.includes(source.replace('export function ', 'function ')));
});
