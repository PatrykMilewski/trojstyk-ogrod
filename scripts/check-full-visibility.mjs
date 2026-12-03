import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
const load = async (path) =>
  import('data:text/javascript;base64,' + (await readFile(new URL(path, import.meta.url))).toString('base64'));
const THREE = await load('../trzy-domy-3d/full-assets/three-core.js');
const { createFullVisibility } = await load('../src/model/full-visibility.js');

function fixture({ hole = false, mirror = false, multiple = false, renderer = {} } = {}) {
  const scene = new THREE.Scene(),
    home = new THREE.Group(),
    material = new THREE.MeshStandardMaterial({ side: THREE.FrontSide });
  scene.add(home);
  function solid(x, y, w, h) {
    const geometry = new THREE.BoxGeometry(w, h, 0.18);
    const wall = new THREE.Mesh(geometry, multiple ? Array.from({ length: 6 }, () => material.clone()) : material);
    wall.name = 'fixture-wall';
    wall.position.set(x, y, 0);
    if (mirror) wall.scale.x = -1;
    home.add(wall);
    return wall;
  }
  const wall = hole ? solid(-1.5, 0, 1.8, 5) : solid(0, 0, 5, 5);
  if (hole) solid(1.5, 0, 1.8, 5);
  const target = new THREE.Mesh(
    new THREE.BoxGeometry(0.2, 0.2, 0.2),
    new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.6 }),
  );
  target.position.z = -2;
  home.add(target);
  const camera = new THREE.PerspectiveCamera(65, 1, 0.1, 100);
  camera.position.z = 4;
  camera.lookAt(0, 0, 0);
  camera.updateProjectionMatrix();
  const visibility = createFullVisibility(THREE, scene, { renderer });
  const set = { root: home, batches: [] };
  function check() {
    scene.updateMatrixWorld();
    camera.updateWorldMatrix(true, false);
    const hidden = [];
    if (visibility.begin(camera, [home])) visibility.mark(set, hidden);
    const culled = hidden.includes(target);
    for (const o of hidden) o.visible = true;
    return culled;
  }
  return { scene, home, wall, target, camera, check, visibility, set, renderer };
}

test('current camera certifies occlusion behind a mirrored fully drawn six-material wall', () => {
  const { check, camera, target } = fixture({ mirror: true, multiple: true });
  assert.equal(check(), true);
  assert.equal(target.visible, true);
  camera.position.set(6, 0, -1);
  camera.lookAt(target.position);
  assert.equal(check(), false);
});

test('openings, glass, sparse material groups and near-clipped walls stay open', () => {
  assert.equal(fixture({ hole: true }).check(), false);
  const a = fixture();
  a.wall.material.transparent = true;
  assert.equal(a.check(), false);
  const b = fixture({ multiple: true });
  b.wall.geometry.groups.pop();
  assert.equal(b.check(), false);
  const c = fixture();
  c.camera.position.z = 0.04;
  c.camera.near = 0.15;
  c.camera.updateProjectionMatrix();
  assert.equal(c.check(), false);
});

test('material, shader, frustum and stencil opt-outs preserve their source draw', () => {
  for (const change of [
    (o) => {
      o.frustumCulled = false;
    },
    (o) => {
      o.material.depthTest = false;
    },
    (o) => {
      o.material.stencilWrite = true;
    },
    (o) => {
      o.material.polygonOffset = true;
    },
    (o) => {
      o.onBeforeRender = () => {};
    },
    (o) => {
      o.material.onBeforeRender = () => {};
    },
  ]) {
    const f = fixture();
    change(f.target);
    assert.equal(f.check(), false);
  }
  const r = { clippingPlanes: [new THREE.Plane()] };
  assert.equal(fixture({ renderer: r }).check(), false);
});

test('changed or removed geometry never reuses a previous visibility verdict', () => {
  const f = fixture();
  assert.equal(f.check(), true);
  f.home.remove(f.wall);
  assert.equal(f.check(), false);
  const g = fixture();
  assert.equal(g.check(), true);
  g.wall.position.x = 7;
  assert.equal(g.check(), false);
  const h = fixture();
  assert.equal(h.check(), true);
  h.target.position.z = 2;
  assert.equal(h.check(), false);
});

test('batched primitives outside the frustum can be removed even when their full material group spans the screen', () => {
  const f = fixture({ hole: true });
  f.target.position.set(40, 0, 0);
  f.scene.updateMatrixWorld();
  f.target.geometry.computeBoundingBox();
  const record = {
    mesh: f.target,
    material: f.target.material,
    geometry: f.target.geometry,
    world: f.target.matrixWorld.clone(),
  };
  f.set.batches = [{ members: [record] }];
  assert.ok(f.visibility.begin(f.camera, [f.home]));
  f.visibility.mark(f.set, []);
  assert.ok(f.visibility.hidden(record));
  f.camera.position.set(40, 0, 4);
  f.camera.lookAt(f.target.position);
  f.visibility.begin(f.camera, [f.home]);
  f.visibility.mark(f.set, []);
  assert.equal(f.visibility.hidden(record), false);
});

test('joining coplanar triangles never covers a hole in a single mesh', () => {
  const f = fixture();
  const xy = [
    [-3, -3],
    [3, -3],
    [3, 3],
    [-3, 3],
    [-0.6, -0.6],
    [0.6, -0.6],
    [0.6, 0.6],
    [-0.6, 0.6],
  ];
  const g = new THREE.BufferGeometry();
  g.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      xy.flatMap(([x, y]) => [x, y, 0]),
      3,
    ),
  );
  g.setIndex([0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7]);
  f.wall.geometry = g;
  assert.equal(f.check(), false);
});

test('distant perspective surfaces need enough depth-buffer precision to guarantee separation', () => {
  const renderer = { getContext: () => ({ DEPTH_BITS: 3414, getParameter: () => 24 }) };
  function distant(z) {
    const f = fixture({ renderer });
    f.wall.geometry = new THREE.BoxGeometry(450, 450, 0.18);
    f.target.position.z = z;
    f.camera.position.z = 500;
    f.camera.near = 0.01;
    f.camera.far = 1000;
    f.camera.updateProjectionMatrix();
    return f.check();
  }
  assert.equal(distant(-0.15), false);
  assert.equal(distant(-20), true);
});
