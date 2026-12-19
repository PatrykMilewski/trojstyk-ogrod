import assert from 'node:assert/strict';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

import { house, load, neighbors, read, section, THREE } from './model-191-fixture.mjs';

const registry = JSON.parse(await read('../trzy-domy-3d/model-dimensions.json'));
const parcel = neighbors.parcels['191'].coordinates[0];
const { addFelicje191Model, FELICJE_191_SPEC } = await load(await read('../trzy-domy-3d/felicje-191.js'));
const { addFelicjeAdaptacja191Model, FELICJE_ADAPTACJA_191_SPEC } = await load(await read('../trzy-domy-3d/felicje-adaptacja-191.js'));
const { addStodola191Interior } = await load(await read('../trzy-domy-3d/stodola-191.js'));
const { buildConcept191, addStodola2191Interior, buildHouse191Stodola2 } = await load(await read('../trzy-domy-3d/stodola2-191.js'));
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
  assert.deepEqual(selected.sort(), ['felicje-adaptacja', 'hk166', 'nasza-icon', 'nasza-icon-2', 'stodola2']);
  assert.deepEqual(registry.parcel191Designs.filter(r=>!r.archived).map(r => r.id).sort(), selected);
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

for (const [id,width,depth] of [['hk166',15.14,13.85],['nasza-icon',13.64,15.59],['nasza-icon-2',13.84,15.59]]) {
 test(id+' footprint, floor views and stairs',()=>{
  const model=buildConcept191({id,THREE,parcel,scene:new THREE.Scene()});
  checkRecord(id,{width,depth},measureMeshes(model.group,m=>['facade','glass'].includes(m.name)));
  if(id==='nasza-icon'){
   const rearParts=model.group.children.filter(o=>o.position.y>depth-.2&&Math.abs(o.position.x-4.25)<.001);
   const band=rearParts.find(o=>o.name==='facade');
   assert.ok(band&&!band.material.transparent,'opaque wall above the ground-floor glass');
   assert.ok(Math.abs(band.geometry.parameters.depth-.85)<1e-6);
   assert.ok(Math.abs(band.position.z-2.775)<1e-6);
   const pane=rearParts.find(o=>o.name==='glass');
   const [lower,upper]=rearParts.filter(o=>o.name==='sill').sort((a,b)=>a.position.z-b.position.z);
   const edge=(obj,sign)=>obj.position.z+sign*obj.geometry.parameters.depth/2;
   assert.ok(Math.abs(edge(lower,-1))<1e-6);
   assert.ok(Math.abs(edge(lower,1)-edge(pane,-1))<1e-6);
   assert.ok(Math.abs(edge(pane,1)-edge(upper,-1))<1e-6);
   assert.ok(Math.abs(edge(upper,1)-2.35)<1e-6);
  }
  const rear=[],side=[];
  model.group.traverse(obj=>{
   if(obj.name!=='glass')return;
   const {x,y,z}=obj.position;
   const {width:w,depth:d}=obj.geometry.parameters;
   if(y>depth-.2)rear.push([x-w/2,x+w/2]);
   if(x>8-0.01&&x<8.5&&y>9)side.push({z,d});
  });
  const span=id==='hk166'?8.14:8.5;
  assert.ok(rear.length>=2&&rear.every(([l,r])=>l>=.5&&r<=span-.5),'solid garden corners on both floors');
  assert.ok(side.length&&side.every(({z,d})=>z<3.2&&d<3),'no continuous glazing along terrace');
  assert.equal(model.navigation.ramps.length,2);
  assert.equal(model.ring.length,id==='nasza-icon'?6:8);
  for(const mode of ['ground','upper','all']){
   model.showLevel(mode);
   const names=new Set();
   model.group.traverseVisible(obj=>names.add(obj.name));
   assert.equal(names.has('roof'),mode==='all');
   assert.equal(names.has('floor'),mode!=='ground');
   assert.ok(names.has('ground'));
  }
 });
}

for(const id of ['hk166','nasza-icon','nasza-icon-2']){
 test(id+' roof lights, gables and unobstructed pantry access',()=>{
  const model=buildConcept191({id,THREE,parcel,scene:new THREE.Scene()});
  model.group.updateMatrixWorld(true);
  const lights=[],roof=[],panels=[];
  model.group.traverse(o=>{
   if(o.name==='roof-glass')lights.push(o);
   if(o.name==='roof')roof.push(o);
   if(o.name==='gable-glass')panels.push(o);
   if(o.geometry){
    o.geometry.computeBoundingSphere();
    assert.ok(Number.isFinite(o.geometry.boundingSphere.radius),o.name);
   }
  });
  assert.equal(lights.length,id==='hk166'?6:7);
  assert.ok(panels.length>=3);
  assert.ok(model.group.getObjectByName('partition-top'));
  for(const light of lights){
   const centre=light.localToWorld(light.geometry.boundingSphere.center.clone());
   const ray=new THREE.Raycaster(centre.clone().add(new THREE.Vector3(0,0,1)),new THREE.Vector3(0,0,-1));
   assert.equal(ray.intersectObjects(roof,false).length,0,'opaque roofing behind skylight');
  }
  const route=id==='hk166'?[[3,5.65],[3.92,5.65],[4.7,5.65],[4.7,7.5]]:
   [[5.58,6.32],[5.58,6.63],[5.58,7.85],[4.98,7.85],[4.42,7.85],[4.42,9.12],[3.2,7.85]];
  for(const [x,y] of route){
   const origin=new THREE.Vector3(...model.localToWorld([x,y,1.8]));
   const ray=new THREE.Raycaster(origin,new THREE.Vector3(0,0,-1),0,1.75);
   const hits=ray.intersectObject(model.group,true);
   assert.deepEqual(hits.map(hit=>hit.object.name),[],'passage at '+x+','+y);
  }
  model.showLevel('upper');
  model.group.traverseVisible(o=>assert.ok(!['roof-glass','partition-top','roof'].includes(o.name)));
 });
}

// Compare same-facing box faces in plan coordinates. Opposing faces at a
// shared construction joint and edges that merely touch are intentional.
function overlappingBoxFaces(root) {
 const planes=new Map(), conflicts=[];
 root.updateMatrixWorld(true);
 const inverse=root.matrixWorld.clone().invert();
 root.traverseVisible(mesh=>{
  if(mesh.geometry?.type!=='BoxGeometry')return;
  const local=inverse.clone().multiply(mesh.matrixWorld);
  const elements=local.elements;
  if([1,2,4,6,8,9].some(i=>Math.abs(elements[i])>1e-7))return;
  mesh.geometry.computeBoundingBox();
  const bounds=mesh.geometry.boundingBox.clone().applyMatrix4(local);
  for(const axis of ['x','y','z'])for(const side of ['min','max']){
   const key=axis+side, bucket=planes.get(key)??[];
   for(const other of bucket){
    if(Math.abs(bounds[side][axis]-other.bounds[side][axis])>.0001)continue;
    const overlap=['x','y','z'].filter(k=>k!==axis).map(k=>
     Math.min(bounds.max[k],other.bounds.max[k])-Math.max(bounds.min[k],other.bounds.min[k]));
    if(overlap.every(d=>d>.0001))conflicts.push([other.name,mesh.name,key,bounds[side][axis]]);
   }
   bucket.push({name:mesh.name,bounds});
   planes.set(key,bucket);
  }
 });
 return conflicts;
}

for(const id of ['nasza-icon','nasza-icon-2','hk166']){
 test(id+' has no overlapping box faces during orbit or in cutaways',()=>{
  const model=buildConcept191({id,THREE,parcel,scene:new THREE.Scene()});
  for(const level of ['all','ground','upper']){
   model.showLevel(level);
   assert.deepEqual(overlappingBoxFaces(model.group),[],level);
  }
  // Simulate the original defect by extending a floor through a facade.
  const floor=model.group.getObjectByName('floor');
  floor.scale.x=(floor.geometry.parameters.width+.23)/floor.geometry.parameters.width;
  floor.position.x-=.115;
  assert.ok(overlappingBoxFaces(model.group).some(([a,b,key])=>
   key==='xmin'&&[a,b].includes('floor')&&[a,b].includes('facade')));
 });
}

test('Nasza ICON • plan C uses the gallery opening, eight places and the folded chair',()=>{
 const model=buildConcept191({id:'nasza-icon',THREE,parcel,scene:new THREE.Scene()});
 const obs=model.navigation.obstacles;
 assert.equal(obs.filter(o=>/^dining-chair-/.test(o.id)).length,8);
 const arm=model.group.getObjectByName('living-armchair');
 const screen=model.group.getObjectByName('tv-screen');
 const gaze=new THREE.Vector3(-1,0,0).applyQuaternion(arm.quaternion);
 const target=new THREE.Vector3(.625,screen.position.y,0).sub(arm.position).normalize();
 assert.ok(gaze.dot(target)>.99999);
 assert.ok(Math.abs(arm.position.distanceTo(new THREE.Vector3(.625,13.65,0))-3.17)<.005);
 const island=obs.find(o=>o.id==='kitchen-island').ring;
 const dist=(i,j)=>Math.hypot(...island[i].map((q,k)=>q-island[j][k]));
 assert.ok(Math.abs(dist(0,1)-2.4)<1e-6&&Math.abs(dist(1,2)-.7)<1e-6);
 model.group.updateMatrixWorld(true);
 const floors=model.upper.children.filter(m=>m.name==='floor');
 for(const [x,y,hasFloor] of [[6.2,9.5,true],[4.3,12,false],[8.65,5.5,false]]){
  const origin=new THREE.Vector3(...model.localToWorld([x,y,4]));
  const ray=new THREE.Raycaster(origin,new THREE.Vector3(0,0,-1),0,1.1);
  assert.equal(ray.intersectObjects(floors,false).length>0,hasFloor);
 }
});

test('Nasza ICON • recessed entry, sliding glazing and pantry hinge match the current drawing',()=>{
 const m=buildConcept191({id:'nasza-icon',THREE,parcel,scene:new THREE.Scene()});
 const get=id=>m.group.getObjectByName(id);
 const approach=(x,y)=>m.updateHallDoors(new THREE.Vector3(...m.localToWorld([x,y,1.56])));
 const sliding=get('vestibule-glass-door'),pantry=get('concealed-pantry-door');
 assert.equal(get('front-entry-door').position.y,1.50);
 assert.equal(get('vestibule-glass-door-clear-glass').material.transparent,true);
 const shelf=m.navigation.obstacles.find(o=>o.id==='pantry-fitted-kitchen');
 assert.deepEqual(shelf.ring[0],m.localToWorld([5.1,8.45]).slice(0,2));
 assert.deepEqual(pantry.position.toArray(),[4.91,8.444,0]);
 approach(7.46,3.8);
 assert.ok(sliding.position.x>=7.80);
 approach(4.83,7.99);
 assert.ok(Math.abs(pantry.rotation.z+Math.PI)<1e-8);
 assert.ok(pantry.position.x-pantry.userData.width>3.9);
 assert.equal(sliding.position.x,6.904);
 m.updateHallDoors(null);
 assert.equal(pantry.rotation.z,-Math.PI/2);
});

test('Nasza ICON • the kitchen slider clears the route to the greenhouse and parks beside the table',()=>{
 const m=buildConcept191({id:'nasza-icon',THREE,parcel,scene:new THREE.Scene()});
 const moving=m.group.getObjectByName('kitchen-garden-slider');
 const point=(x,y,z)=>new THREE.Vector3(...m.localToWorld([x,y,z]));
 const across=y=>{
  m.group.updateMatrixWorld(true);
  const a=point(1.13,y,1.15),b=point(-.91,y,1.15);
  return new THREE.Raycaster(a,b.clone().sub(a).normalize(),0,a.distanceTo(b))
    .intersectObject(m.group,true).map(hit=>hit.object.name);
 };
 assert.ok(across(8.52).includes('kitchen-garden-slider-pane'));
 m.updateHallDoors(point(.65,8.52,1.6));
 assert.ok(Math.abs(moving.position.y-9.24)<1e-6);
 for(const y of [8.14,8.52,8.92])assert.deepEqual(across(y),[]);
 assert.ok(across(10.2).includes('kitchen-garden-fixed-pane'));
 assert.ok(across(11.9).includes('facade'));
 assert.ok(m.navigation.obstacles.some(o=>o.id==='living-fireplace'));
 m.updateHallDoors(point(-1.3,8.52,1.6));
 assert.ok(across(8.52).includes('kitchen-garden-slider-pane'));
});

test('Nasza ICON • closed stair section, fitted fronts, recessed utility shelves and office storage',()=>{
 const m=buildConcept191({id:'nasza-icon',THREE,parcel,scene:new THREE.Scene()});
 m.group.updateMatrixWorld(true);
 const count=name=>m.group.children.filter(o=>o.name===name).length;
 assert.equal(count('stair-cabinet-front'),6);
 assert.equal(count('stair-baluster'),96);
 assert.equal(count('stair-corner-return'),1);
 assert.ok(m.upper.getObjectByName('stair-corner-return'));
 assert.equal(count('utility-niche-shelf'),2);
 assert.equal(count('office-shelf'),3);
 assert.ok(count('office-shelf-book')>15);
 const hit=(start,end,filter=()=>true)=>{
  const [a,b]=[start,end].map(p=>new THREE.Vector3(...m.localToWorld(p)));
  return new THREE.Raycaster(a,b.clone().sub(a).normalize(),0,a.distanceTo(b))
    .intersectObject(m.group,true).find(h=>filter(h.object.name))?.object.name;
 };
 for(const y of [6.3,6.9,7.6]){
  assert.equal(hit([10.25,y,.66],[9.12,y,.66]),'utility-niche-back');
  assert.equal(hit([10.25,y,1.43],[9.12,y,1.43]),'utility-niche-lintel');
 }
 for(const x of [8.44,9.36])for(let i=0;i<8;i++){
  const y=5.145+i*.25,top=(x<8.9?i+1:17-i)*1.6/9;
  assert.equal(hit([x,y,top+.01],[x,y,top-.001]),'tread');
  assert.equal(hit([x,y,top-.034],[x,y,top-.036],name=>name!=='tread'),'stair-flight-'+(x<8.9?0:1));
 }
 assert.equal(hit([8.18,7.9,1.44],[8.18,8.4,1.44],name=>name!=='stair-landing-slab'),'stair-corner-return');
});

test('Nasza ICON 2 • shifted landing, aligned entry and three centred terrace panes',()=>{
 const make=id=>buildConcept191({id,THREE,parcel,scene:new THREE.Scene()});
 const a=make('nasza-icon'),b=make('nasza-icon-2');
 const get=(model,name)=>model.group.getObjectByName(name);
 const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-5,x+' vs '+y);
 for(const name of ['landing','stair-photo-wall','guest-office-door',
   'plant-room-door','bath-floor','office-shelf','stair-head-top']){
  near(get(b,name).position.y-get(a,name).position.y,1.5);
 }
 for(const name of ['front-entry-door','tv-screen','pantry-garage-door','entry-garage-door']){
  assert.deepEqual(get(b,name).position.toArray(),get(a,name).position.toArray());
 }
 near(Math.hypot(...get(b,'tv-screen').userData.panelSize),75*.0254);
 assert.ok(get(b,'tv-75')&&get(a,'tv-65'));
 const mixer=get(b,'thermomix');
 near(mixer.position.z,.95);
 const bounds=new THREE.Box3().setFromObject(mixer);
 assert.ok(bounds.min.y>6.79&&bounds.max.y<7.37&&bounds.max.z<1.58);
 assert.ok(bounds.min.x>.84&&bounds.max.x<2.26);
 near(get(b,'entry-bench-seat').geometry.parameters.width,1.55);
 const panes=b.group.children.filter(o=>o.name==='glass'&&o.position.x>8&&o.position.x<8.5&&o.position.y>10);
 assert.equal(panes.length,3);
 panes.forEach((pane,i)=>near(pane.position.y,12.025+i*1.04));
 assert.equal(get(a,'china-glass'),undefined);
 assert.equal(b.group.children.filter(o=>o.name==='china-glass').length,2);
 const cabinet=b.navigation.obstacles.find(o=>o.id==='china-cabinet');
 assert.deepEqual(cabinet.ring[0],b.localToWorld([7.58,10]).slice(0,2));
 assert.deepEqual(cabinet.ring[2],b.localToWorld([8,11]).slice(0,2));
 b.updateHallDoors(new THREE.Vector3(...b.localToWorld([7.46,5.30,1.56])));
 assert.ok(get(b,'vestibule-glass-door').position.x>=7.80);
 const upperParts=b.upper.children;
 const banks=upperParts.filter(o=>/^storage-.*-body$/.test(o.name));
 assert.equal(banks.length,4);
 for(const part of banks)near(part.geometry.parameters.width,.565);
 const left=banks.find(o=>o.position.x<12),right=banks.find(o=>o.position.x>12);
 near(right.position.x-left.position.x-.565-.070,1.10);
 near(get(b,'gallery-top').position.x,(5.54+7.97)/2);
 const parents=upperParts.find(o=>o.name.endsWith('-mattress')&&o.position.x>10);
 near(parents.position.x,11.64);
 // Check the low end of every wardrobe part against the street roof.
 b.upper.traverse(o=>{
  if(!o.name.startsWith('storage-')||o.geometry?.type!=='BoxGeometry')return;
  const {height,depth}=o.geometry.parameters;
  const y=o.position.y-height/2;
  const roofZ=8.1-.91*4.25+.91*(y-1.5);
  assert.ok(o.position.z+depth/2<roofZ,o.name);
 });
 const point=(x,y)=>b.localToWorld([x,y]).slice(0,2);
 assert.deepEqual(b.navigation.ramps[0].start,point(8.45,6.52));
 assert.deepEqual(b.navigation.ramps[1].end,point(9.35,6.52));
});

test('Nasza ICON 2 • full-height transparent hall screen with a clear sliding passage',()=>{
 const b=buildConcept191({id:'nasza-icon-2',THREE,parcel,scene:new THREE.Scene()});
 b.showLevel('all');
 const slide=b.group.getObjectByName('vestibule-glass-door');
 assert.equal(b.group.getObjectByName('door-pocket'),undefined);
 assert.ok(Math.abs(slide.position.y-5.362)<1e-6,'track offset towards hall');
 const through=(x,z)=>{
  b.group.updateMatrixWorld(true);
  const [a,c]=[5.265,5.395].map(y=>new THREE.Vector3(...b.localToWorld([x,y,z])));
  return new THREE.Raycaster(a,c.clone().sub(a).normalize(),0,a.distanceTo(c))
    .intersectObject(b.group,true).map(h=>h.object);
 };
 for(const x of [6.72,7.41,8.43,9.31])for(const z of [.09,1.05,2.74]){
  const hits=through(x,z);
  assert.ok(hits.length&&hits.every(o=>o.material.transparent),x+' at '+z);
 }
 b.updateHallDoors(new THREE.Vector3(...b.localToWorld([7.4,5.34,1.6])));
 assert.ok(slide.position.x>7.90);
 assert.equal(through(7.4,1.05).length,0);
 assert.ok(through(8.43,1.05).length>=2);
});

test('Nasza ICON 2 • clear utility recess follows flight and landing, tiles continue inside',()=>{
 const m=buildConcept191({id:'nasza-icon-2',THREE,parcel,scene:new THREE.Scene()});
 m.group.updateMatrixWorld(true);
 const get=name=>m.group.getObjectByName(name);
 for(const name of ['shelf','cap','jamb','lintel'])assert.equal(get('utility-niche-'+name),undefined);
 assert.ok(get('stair-cabinet-front'));
 const material=get('utility-floor').material;
 assert.ok(material.map);
 for(const name of ['utility-entry','utility-niche-floor'])assert.equal(get(name).material.map,material.map);
 const hit=(y,z)=>{
  const [a,b]=[10.01,9.12].map(x=>new THREE.Vector3(...m.localToWorld([x,y,z])));
  return new THREE.Raycaster(a,b.clone().sub(a).normalize(),0,a.distanceTo(b)).intersectObject(m.group,true)[0]?.object.name;
 };
 for(const [y,h] of [[7.71,2.016],[8.49,1.4613],[8.58,1.2622],[9.2,1.2622]]){
  for(const z of [.02,.41,.81,h-.01])assert.equal(hit(y,z),'utility-niche-back',y+' at '+z);
  assert.equal(hit(y,h+.01),'utility-niche-soffit');
 }
});

test('Nasza ICON 2 • matching pantry veneer swings with the kitchen-side leaf',()=>{
 const b=buildConcept191({id:'nasza-icon-2',THREE,parcel,scene:new THREE.Scene()});
 const get=name=>b.group.getObjectByName(name);
 const door=get('concealed-pantry-door'),face=get('kitchen-pantry-door-front');
 assert.equal(face.parent,door);
 assert.equal(get('kitchen-pantry-door-crown').parent,b.group);
 for(const part of ['door-front','tower-front','end-front','door-crown']){
  assert.equal(get('kitchen-pantry-'+part).material,get('kitchen-tall-fridge').material);
 }
 const path=()=>{
  b.group.updateMatrixWorld(true);
  const [a,c]=[4.32,5.36].map(x=>new THREE.Vector3(...b.localToWorld([x,8,1.06])));
  return new THREE.Raycaster(a,c.clone().sub(a).normalize(),0,a.distanceTo(c)).intersectObject(b.group,true);
 };
 assert.equal(path()[0].object,face);
 b.updateHallDoors(new THREE.Vector3(...b.localToWorld([4.75,8,1.6])));
 assert.equal(door.rotation.z,-Math.PI);
 assert.ok(door.position.x-door.userData.width>3.9);
 assert.equal(path().length,0);
 b.updateHallDoors(null);
 assert.equal(path()[0].object,face);
});
