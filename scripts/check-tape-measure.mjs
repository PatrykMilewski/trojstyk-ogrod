import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';

const html = await readFile(new URL('../trzy-domy-3d/standalone.html', import.meta.url), 'utf8');
const imports = JSON.parse(html.split('<script type="importmap">')[1].split('</script>')[0]).imports;
const THREE = await import(imports['three/core']);
const source = await readFile(new URL('../src/model/tape-measure.js', import.meta.url));
const {createTapePicker, setupTapeMeasure} = await import('data:text/javascript;base64,' + source.toString('base64'));

function setup() {
  const scene = new THREE.Scene(), camera = new THREE.OrthographicCamera(-2, 2, 2, -2, .1, 30);
  camera.position.z = 10;
  const surface = z => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), new THREE.MeshBasicMaterial());
    mesh.position.z = z; scene.add(mesh); mesh.updateWorldMatrix(true, false);
    return mesh;
  };
  return {scene, camera, surface};
}

test('hits the nearest rendered surface, ignores hidden groups, camera layers and dimension guides', () => {
  const {scene, camera, surface} = setup();
  surface(0);
  const glass = surface(1);
  glass.rotation.x = .25; glass.material.transparent = true; glass.material.opacity = .22;
  const hidden = new THREE.Group(); hidden.visible = false; hidden.add(surface(5)); scene.add(hidden);
  surface(4).layers.set(1);
  surface(3).material.colorWrite = false;
  surface(2).name = 'icon-floor-dimensions';
  scene.updateMatrixWorld(true);
  const pick = createTapePicker(THREE, scene);
  const at = {x:.2, y:.4}, hit = pick(at, camera);
  assert(Math.abs(hit.point().z - (1 + .8 * Math.tan(.25))) < .00001);
  glass.visible = false;
  assert.equal(hit.visible(camera), false);
  assert.equal(pick(at, camera).point().z, 0);
});

test('measurement anchors follow the selected instance and parent transforms', () => {
  const {scene,camera} = setup();
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1), new THREE.MeshBasicMaterial(), 2);
  mesh.setMatrixAt(0, new THREE.Matrix4().makeTranslation(3,0,1));
  mesh.setMatrixAt(1, new THREE.Matrix4().makeTranslation(0,0,2)); scene.add(mesh);
  scene.updateMatrixWorld(true);
  const point = createTapePicker(THREE,scene)({x:0,y:0},camera);
  assert.deepEqual(point.point().toArray(), [0,0,2.5]);
  mesh.setMatrixAt(1, new THREE.Matrix4().makeTranslation(1,0,3));
  mesh.position.x = 2; mesh.updateWorldMatrix(true, false);
  assert.deepEqual(point.point().toArray(), [3,0,3.5]);
});

class Element extends EventTarget {
  style = {};
  children = [];
  classList = {toggle() {}};
  attributes = new Map();
  append(...nodes) { for (const node of nodes) { this.children.push(node); node.parent = this; } }
  remove() { this.parent.children = this.parent.children.filter(x => x !== this); }
  setAttribute(key, value) { this.attributes.set(key, String(value)); }
  removeAttribute(key) { this.attributes.delete(key); }
  getBoundingClientRect() { return {left:0, top:0, width:400, height:400}; }
}

test('live measurement follows cursor, commits at second tap, repeats, clears and exits', t => {
  const {scene, camera, surface} = setup();
  surface(0);
  const box = new THREE.Mesh(new THREE.BoxGeometry(1,1,1), new THREE.MeshBasicMaterial());
  box.position.set(1,0,.5); scene.add(box); scene.updateMatrixWorld(true);
  let frame;
  t.after(() => { delete globalThis.requestAnimationFrame; delete globalThis.cancelAnimationFrame; });
  globalThis.requestAnimationFrame = callback => { frame = callback; return 1; };
  globalThis.cancelAnimationFrame = () => { frame = null; };
  const doc = new EventTarget(), nodes = new Map();
  const element = () => { const node = new Element(); node.ownerDocument = doc; return node; };
  const by = id => { if (!nodes.has(id)) nodes.set(id, element()); return nodes.get(id); };
  doc.createElementNS = element; doc.getElementById = by;
  const canvas = element(), measure = setupTapeMeasure({THREE,scene,canvas,getCamera:()=>camera});
  const click = id => by('tape-' + id).dispatchEvent(new Event('click'));
  assert.equal(measure.tap({x:0,y:0}), false);
  click('toggle'); measure.tap({x:0,y:0});
  assert.equal(measure.getState().pending,true);
  canvas.dispatchEvent(Object.assign(new Event('pointermove'), {isPrimary:true, clientX:300, clientY:200}));
  frame();
  const graphic = by('tape-overlay').children[0];
  assert.equal(graphic.children.at(-1).textContent, '1,41 m');
  assert.equal(graphic.attributes.get('class'), 'draft');
  measure.tap({x:.5, y:0});
  assert.equal(graphic.attributes.has('class'),false);
  assert(Math.abs(measure.getState().lengths[0] - Math.SQRT2) < 1e-8);
  measure.tap({x:0,y:0}); measure.tap({x:-.25,y:0});
  assert.equal(by('tape-overlay').children[1].children.at(-1).textContent,'50 cm');
  click('end'); assert.equal(measure.getState().active,false);
  click('toggle'); measure.tap({x:0,y:0}); click('clear');
  assert.deepEqual(measure.getState(), {active:true,pending:false,lengths:[]});
  assert.equal(by('tape-overlay').children.length, 0);
});

test('large indexed terrain agrees with native triangle hits, including drawRange and holes', () => {
  const {scene,camera} = setup();
  const geometry = new THREE.PlaneGeometry(5,5,100,100), positions = geometry.attributes.position;
  for (let i = 0; i < positions.count; i++) positions.setZ(i, .2 * Math.sin(positions.getX(i) * 2));
  geometry.setDrawRange(3*50, geometry.index.count / 2);
  const object = new THREE.Mesh(geometry,new THREE.MeshBasicMaterial()); scene.add(object);
  camera.updateMatrixWorld(); scene.updateMatrixWorld();
  const pick = createTapePicker(THREE,scene), reference = new THREE.Raycaster(), range = geometry.drawRange;
  for (const x of [-.8,-.4,0,.4,.8]) for (const y of [-.8,-.4,.15,.4,.8]) {
    const ndc = {x,y}; reference.setFromCamera(ndc,camera);
    const native = reference.intersectObject(object)[0], hit = pick(ndc,camera);
    assert.equal(Boolean(hit),Boolean(native));
    if (hit) assert(hit.point().distanceTo(native.point) < 1e-8);
    assert.equal(geometry.drawRange,range);
  }
});

test('picking sees through the holes of alpha-tested foliage and mesh fences', () => {
  const {scene,camera,surface} = setup(); surface(0);
  const card = surface(1);
  const pixels = new Uint8ClampedArray([255,255,255,0,255,255,255,255]);
  const image = {width:2,height:1,getContext:()=>({getImageData:()=>({width:2,height:1,data:pixels})})};
  card.material.map = new THREE.CanvasTexture(image);
  card.material.alphaTest = .25;
  const pick = createTapePicker(THREE,scene);
  assert.equal(pick({x:-.5,y:0},camera).point().z,0);
  assert.equal(pick({x:.5,y:0},camera).point().z,1);
});

test('RGBA data textures use green for perforated guard masks and alpha for woven cane', () => {
  const {scene,camera,surface} = setup(); surface(0);
  const card = surface(1);
  const bytes = new Uint8Array([255,0,255,255, 255,255,255,0]);
  const texture = new THREE.DataTexture(bytes, 1, 2, THREE.RGBAFormat);
  const pick = createTapePicker(THREE,scene);
  card.material.alphaTest = .25;
  card.material.alphaMap = texture;
  const height = y => pick({x:0,y},camera).point().z;
  assert.equal(height(-.5), 0);
  assert.equal(height(.5), 1);
  card.material.alphaMap = null;
  card.material.map = texture;
  assert.equal(height(-.5), 1);
  assert.equal(height(.5), 0);
});
