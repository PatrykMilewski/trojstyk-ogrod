import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
const load = source => import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
const html = await readFile(new URL('../trzy-domy-3d/standalone.html', import.meta.url), 'utf8');
const imports = JSON.parse(html.split('<script type="importmap">')[1].split('</script>')[0]).imports;
const core = Buffer.from(imports.three.split(',')[1], 'base64').toString('utf8').replaceAll("'three/core'", `'${imports['three/core']}'`);
const THREE = await load(core);
const marker = 'const [source,garden,house,neighbors]=';
const start = html.indexOf(marker) + marker.length;
const [, , house] = JSON.parse(html.slice(start, html.indexOf(';\nconst landscaping=', start)));
const interiorSource = await readFile(new URL('../src/model/interior.js', import.meta.url), 'utf8');
const sourceOnly = process.env.INTERIOR_SOURCE_ONLY === '1';
test('published interior renderer matches source', { skip: sourceOnly }, () => {
  assert(html.includes(interiorSource.replaceAll('export ', '')), 'Interior renderer must match the published runtime');
});
const { addIconInterior } = await load(interiorSource);
const { createWalkMotion, createWalkCollision, mergeInteriorNavigation } = await load(await readFile(new URL('../src/model/walk.js', import.meta.url), 'utf8'));
const data = JSON.parse(await readFile(new URL('../trzy-domy-3d/interior-data.json', import.meta.url), 'utf8'));
test('room dimensions agree with the Icon A03/A04 and enclose the finished floor outlines', () => {
  const areas = [35.87, 6.37, 4.32, 61.04, 5.39, 10.35, 3.37, 12.63, 13.14,
    16.93, 5.95, 14.23, 16.02, 6.47, 5.52, 5.12, 13.57];
  assert.deepEqual(data.rooms.map(room => room.area), areas);
  const spansMm = [[5950, 6030], [3110, 2460], [2700, 1600], [8400, 8040], [4490, 1200],
    [4610, 3260], [2570, 1430], [2800, 4510], [5100, 2790], [7500, 3100], [4270, 1900],
    [4270, 4400], [4890, 6580], [2470, 4080], [2640, 3110], [2450, 3110], [4200, 4250]];
  for (const [i, room] of data.rooms.entries()) {
    const [left, front, right, back] = room.box;
    assert.deepEqual([right - left, back - front].map(m => Math.round(m * 1000)), spansMm[i], room.id);
    if (!room.outline) continue;
    const x = room.outline.map(point => point[0]);
    const y = room.outline.map(point => point[1]);
    assert.deepEqual(room.box, [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)], room.id);
  }
});
const embedded = html.match(/const interiorData=(.*);\nconst interior=addIconInterior/);
assert(embedded, 'Embedded interior dimensions');
test('published interior dimensions match source', { skip: sourceOnly }, () => {
  assert.deepEqual(JSON.parse(embedded[1]), data, 'Interior dimensions must match published runtime');
});
const interiorScene = new THREE.Scene();
const interior = addIconInterior({ THREE, scene: interiorScene, house, data });
const { navigation, localToWorld } = interior;
test('finished air valves sit against real room surfaces with a clear face and no exposed ductwork',()=>{
  const group=interiorScene.getObjectByName('icon-193-interior');
  group.updateMatrixWorld(true);
  const surfaces=[],valves=[];
  group.traverse(part=>{
    if(part.userData.kind==='finished-air-terminal') valves.push(part);
    if(part.isMesh&&!part.name.startsWith('hrv-')) surfaces.push(part);
    if(part.name.startsWith('hrv-')) assert.match(part.name,/-(bezel|annulus|valve)$/);
  });
  assert.equal(valves.filter(valve=>valve.userData.side==='supply').length,8);
  assert.equal(valves.filter(valve=>valve.userData.side==='extract').length,11);
  const total=side=>valves.reduce((sum,v)=>sum+(v.userData.side===side?v.userData.flowM3h:0),0);
  assert.equal(total('supply'),365);
  assert.equal(total('extract'),370);
  for(const valve of valves){
    const normal=new THREE.Vector3(0,1,0).applyQuaternion(valve.quaternion).transformDirection(group.matrixWorld);
    for(const [x,z] of [[0,0],[.093,0],[-.093,0],[0,.093],[0,-.093]]){
      const origin=valve.localToWorld(new THREE.Vector3(x,0,z)).addScaledVector(normal,.15);
      const ray=new THREE.Raycaster(origin,normal.clone().negate(),0,.19);
      const hits=ray.intersectObjects(surfaces,false);
      assert.ok(hits.length&&Math.abs(hits[0].distance-.173)<.006,
        valve.name+' supporting surface '+hits[0]?.object.name+' at '+hits[0]?.distance);
    }
  }
});
test('S03–05 connects all 19 valves, both silencers, facade grilles and a separate hood reserve',async()=>{
  const sources=await Promise.all(['indoor-services','ventilation'].map(file=>
    readFile(new URL('../src/model/'+file+'.js', import.meta.url),'utf8')));
  const {createIndoorServices,addVentilation193}=await load(sources.join('\n'));
  const systems=createIndoorServices(THREE,null,data);
  const group=addVentilation193(THREE,systems,interior,data);
  assert.equal(systems.visible,false);
  assert.equal(group.parent,systems);
  assert.deepEqual(group.children.map(floor=>floor.userData.level),['ground','upper']);
  const ducts=group.children.flatMap(floor=>floor.children);
  const branches=ducts.filter(o=>o.name.startsWith('vent-terminal-'));
  assert.equal(branches.length,19);
  for(const branch of branches){
    const {id,to,side,flowM3h}=branch.userData;
    const valve=interior.group.getObjectByName('hrv-'+id+'-valve');
    const marker=group.getObjectByName('vent-marker-'+id);
    assert.deepEqual(marker.position.toArray(),to);
    assert(marker.quaternion.equals(valve.quaternion));
    assert.deepEqual([to,side,flowM3h],[valve.userData.port,valve.userData.side,valve.userData.flowM3h]);
    assert.equal(branch.parent.userData.level,to[2]>3.2?'upper':'ground');
  }
  for(const duct of ducts){
    duct.geometry.computeBoundingSphere();
    assert(Number.isFinite(duct.geometry.boundingSphere.radius),duct.name);
    assert.equal(duct.material.depthTest,false);
    assert.deepEqual(new THREE.Raycaster().intersectObject(duct),[]);
  }
  const route=id=>group.getObjectByName('vent-'+id).userData;
  const grille=id=>interior.group.getObjectByName('air-grille-'+id).userData.port;
  assert.deepEqual(route('intake').from,grille('intake'));
  assert.deepEqual(route('exhaust').to,grille('exhaust'));
  assert.deepEqual(route('hood-reserve').to,grille('hood'));
  assert.equal(route('hood-reserve').reserve,true);
  assert.deepEqual(route('intake').to,[3.8722,6.981,2.80]);
  assert.deepEqual(route('exhaust').from,[4.0474,6.839,2.80]);
  for(const [side,y] of [['supply',6.865],['extract',7.15]]){
    assert.deepEqual(route(side+'-manifold').from,[5.45,y,2.55]);
  }
  const header=route('extract-header'),shaft=route('extract-shaft');
  assert.deepEqual(header.from,route('extract-manifold').to);
  assert.deepEqual(header.to,shaft.from);
  assert.deepEqual(header.to,route('terminal-lazienka-dol').from);
  assert.deepEqual(shaft.to,route('terminal-lazienka-gora').from);
  const [,front,right]=data.rooms.find(r=>r.id==='1.3').box;
  for(const id of ['extract-shaft','terminal-lazienka-gora']){
    const vertices=group.getObjectByName('vent-'+id).geometry.attributes.position;
    for(let i=0;i<vertices.count;i++)
      assert(vertices.getY(i)<front||vertices.getX(i)>right,id+' must clear the open room and collar ties');
  }
  for(const i of [1,2])assert(route('garage-'+i).passive);
});
const stairs = [[7.4, 8.8, 0], [8.39, 9.23, 0], [8.39, 11.31, 1.6], [8.39, 11.8, 1.6],
  [9.35, 11.8, 1.6], [9.35, 11.31, 1.6], [9.35, 9.23, 3.2], [9.35, 8.6, 3.2], [8.7, 8.6, 3.2]];
const routes = {
  '0.1': [[7.4, 5.5], [5.5, 5.5]],
  '0.2': [[7.4, 8.8], [7.1, 9.75], [1.50, 9.75], [1.50, 7.5]],
  '0.3': [[7.4, 5.5], [5.1, 5.5], [5.1, 7.42], [5.73, 7.42]],
  '0.4': [[7.4, 8.8], [7.1, 9.75], [5, 9.75]],
  '0.5': [[7.4, 8.6]],
  '0.6': [[7.5, 6]],
  '0.7': [[7.4, 8.6], [9.81, 8.6], [9.81, 7.32]],
  '0.8': [[7.4, 8.8], [10.6, 8.62], [12, 8.62], [12, 7]],
  '0.9': [[7.4, 8.8], [10.70, 8.8], [10.70, 10.12], [10.3, 10.5], [10.16, 11.9]],
  '1.1': [[5.6, 8.6], [5.6, 4.5], [5.7, 2]],
  '1.2': [[5.6, 8.6], [5.6, 5.1], [3, 5.1]],
  '1.3': [[5.6, 8.6], [5.6, 7.39], [3.5, 7.39]],
  '1.4': [[5.6, 8.6]],
  '1.5': [[5.6, 8.6], [5.6, 6.6], [7.1, 6.6]],
  '1.6': [[9.2, 8.6], [10.45, 8.6], [10.45, 6.8]],
  '1.7': [[10.6, 8.6], [13, 8.6], [13, 6.8]],
  '1.8': [[10.6, 8.6], [10.27, 9.60]],
};
function motionAtEntry() {
  const motion = createWalkMotion(createWalkCollision([]), navigation);
  const spawn = createWalkCollision(navigation.obstacles.filter(item => item.minZ < 1.7 && item.maxZ > 0))
    .safeSpawn(navigation.entry.slice(0, 2));
  motion.reset([...spawn, navigation.entry[2]]); return motion;
}
function follow(motion, route, defaultZ = 0) {
  for (const [x, y, z = defaultZ] of route) {
    const target = localToWorld([x, y, z]), current = motion.getState().position;
    const dx = target[0] - current[0], dy = target[1] - current[1];
    motion.move(1, 0, Math.hypot(dx, dy) / motion.getState().walkSpeedMps, Math.atan2(dx, dy));
    const state = motion.getState();
    assert.ok(Math.hypot(state.position[0] - target[0], state.position[1] - target[1]) < 1e-5, `Blocked route at ${x},${y}`);
    assert.ok(Math.abs(state.floorHeightM - z) < 1e-5, `Wrong floor at ${x},${y}: ${state.floorHeightM}`);
  }
}
for (const [id, route] of Object.entries(routes)) test(`actual room ${id} is reachable from entry`, () => {
  const motion = motionAtEntry(), upper = id.startsWith('1.');
  if (upper) follow(motion, stairs);
  follow(motion, route, upper ? 3.2 : 0);
});
test('actual staircase descends to the ground and upper-floor jump lands on its floor', () => {
  const motion = motionAtEntry(); follow(motion, stairs); follow(motion, [[7.1, 8.6]], 3.2);
  motion.jump(); motion.move(0, 0, 1); assert.equal(motion.getState().floorHeightM, 3.2);
  assert.ok(motion.getState().grounded); follow(motion, [[8.7, 8.6]], 3.2);
  follow(motion, [...stairs].reverse()); assert.equal(motion.getState().floorHeightM, 0);
});
function descendInFrames(route, fps) {
  const combined = mergeInteriorNavigation([{ parcel: '193', navigation }]);
  const motion = createWalkMotion(createWalkCollision([]), combined);
  let start = localToWorld(route[0]);
  motion.reset(start);
  for (const local of route.slice(1)) {
    const end = localToWorld(local), dx = end[0] - start[0], dy = end[1] - start[1];
    const duration = Math.hypot(dx, dy) / 2.2, frames = Math.ceil(duration * fps);
    for (let frame = 1; frame <= frames; frame++) {
      motion.move(1, 0, duration / frames, Math.atan2(dx, dy));
      const { position, floorHeightM, grounded } = motion.getState(), t = frame / frames;
      assert.ok(Math.hypot(position[0] - start[0] - dx * t, position[1] - start[1] - dy * t) < 1e-6,
        `Interrupted descent toward ${local} at frame ${frame}/${frames}`);
      assert.ok(grounded && Math.abs(floorHeightM - (start[2] + (end[2] - start[2]) * t)) < 1e-6);
      assert.ok(Math.abs(position[2] - floorHeightM - 1.7) < 1e-6);
    }
    start = end;
  }
}

test('descent stays continuous across both flight widths and around the landing', () => {
  const [sx, sy, ex, ey] = data.stairs.box;
  const turnY = ey - data.stairs.landingDepth, half = data.stairs.floorHeight / 2;
  for (const [upper, lower, fps] of [[9.2, 8.56, 30], [9.29, 8.5, 60], [9.35, 8.39, 60], [9.50, sx+.31, 120]]) {
    const upperAtTurn = upper + ((ex - data.stairs.width / 2) - upper) * .3;
    const center = (upperAtTurn + lower) / 2, radius = (upperAtTurn - lower) / 2;
    const turn = Array.from({ length: 13 }, (_, i) => {
      const angle = i * Math.PI / 12;
      return [center + radius * Math.cos(angle), turnY + radius * Math.sin(angle), half];
    });
    const foot = lower + ((sx + data.stairs.width / 2) - lower) * .3;
    descendInFrames([[upper - .05, sy - .50, half * 2], [upper, sy, half * 2], ...turn,
      [foot, sy, 0], [foot + .07, sy - .43, 0]], fps);
  }
});

test('the fitted cabinets below the upper flight remain solid from the office', () => {
  const motion = createWalkMotion(createWalkCollision([]), navigation);
  const start = localToWorld([10.45, 10.4, 0]), end = localToWorld([9.12, 10.4, 0]);
  motion.reset(start);
  motion.move(1, 0, 1, Math.atan2(end[0] - start[0], end[1] - start[1]));
  const { position, floorHeightM } = motion.getState();
  const cabinet = data.furniture.find(item => item.id === 'office-under-stair-2');
  const contact = localToWorld([cabinet.box[2] + .28, 10.4, 0]);
  assert.ok(Math.hypot(position[0] - contact[0], position[1] - contact[1]) < 1e-6);
  assert.equal(floorHeightM, 0);
});

test('actual roof slope stops walking toward the low knee wall', () => {
  const motion = motionAtEntry(); follow(motion, stairs); follow(motion, routes['1.1'], 3.2);
  follow(motion, [[3, 3.1], [2, 3.1]], 3.2);
  const target = localToWorld([.5, 3.1]), current = motion.getState().position;
  const dx = target[0] - current[0], dy = target[1] - current[1];
  motion.move(1, 0, Math.hypot(dx, dy) / 2.2, Math.atan2(dx, dy));
  const state = motion.getState();
  assert.ok(Math.hypot(state.position[0] - target[0], state.position[1] - target[1]) > .2);
  assert.ok(state.position[2] <= navigation.ceilingHeight(state.position) + 1e-8);
  assert.equal(state.floorHeightM, 3.2);
});

test('main entrance and terrace slider allow crossing the external walls', () => {
  const motion = createWalkMotion(createWalkCollision([]), navigation);
  motion.reset(localToWorld([7.4, 3.4, 0]));
  follow(motion, [[7.4, 5.2, 0], [7.4, 3.4, 0]]);
  motion.reset(localToWorld([7.5, 15.9, 0]));
  follow(motion, [[9.2, 15.9, 0], [7.5, 15.9, 0]]);
});

test('room 1.3 opens to its pitched roof with a wall-mounted supply valve and an open rope weave', () => {
  const group = interiorScene.getObjectByName('icon-193-interior');
  group.updateMatrixWorld(true);
  const object = name => group.getObjectByName(name);
  for (const name of ['loft-hatch-leaf', 'loft-folding-stair', 'loft-board-0-0']) assert.equal(object(name), undefined);
  const lining = group.children.filter(part => part.name.startsWith('interior-roof-lining-'));
  for (const [x, y, expected] of [[3.31,7.21,6.79],[4.18,6.15,7.66],[4.25,8.63,7.73]]) {
    const ray = new THREE.Raycaster(new THREE.Vector3(...localToWorld([x,y,3.22])), new THREE.Vector3(0,0,1));
    assert.ok(Math.abs(ray.intersectObjects(lining)[0].point.z-expected) < 1e-5);
  }
  const valve = object('hrv-pokoj-2-valve');
  const normal=new THREE.Vector3(0,1,0).applyQuaternion(valve.quaternion);
  assert.ok(normal.x>.70&&normal.z<-.70&&Math.abs(normal.y)<1e-6);
  assert.deepEqual(valve.userData.port.slice(0,2),[3.63,9.44]);
  const woven = object('play-net-woven-bed-back');
  assert.ok(woven.isInstancedMesh && woven.count > 100);
  const hits = [];
  for (let i=0;i<60;i++) {
    const ray = new THREE.Raycaster(new THREE.Vector3(...localToWorld([4.1+i*.002,8.35,4.90])), new THREE.Vector3(0,0,1));
    hits.push(ray.intersectObject(woven).length > 0);
  }
  assert.ok(hits.includes(true) && hits.includes(false), 'both rope and air are visible from below');
  assert(!group.children.some(part=>/^play-net-(guard|post-base)/.test(part.name)));
  const localBounds=part=>new THREE.Box3().setFromPoints(Array.from({length:part.geometry.attributes.position.count},
    (_,i)=>new THREE.Vector3().fromBufferAttribute(part.geometry.attributes.position,i).applyMatrix4(part.matrix)));
  const core=localBounds(object('bedroom-core-rz7'));
  const cabinet=data.furniture.find(item=>item.id==='bedroom-two-wardrobe-side');
  assert(Math.abs(core.min.x-cabinet.box[2])<1e-6);
  assert(Math.abs(core.max.z-7.16)<1e-6 && Math.abs(core.min.z-3.20)<1e-6);
  assert(navigation.obstacles.some(o=>o.id==='bedroom-core-rz7'));
  for(const [x,y] of [[4.7,8.35],[4.7,8.50],[4.7,8.57]]){
    const ray=new THREE.Raycaster(new THREE.Vector3(...localToWorld([x,y,5.8])),new THREE.Vector3(0,0,1),0,.4);
    assert.equal(ray.intersectObjects(group.children.filter(p=>p.name.startsWith('play-net-'))).length,0);
  }
  for(const [i,y] of [6.74,7.48,9.27,10.14].entries()){
    const tie=localBounds(object('bedroom-collar-tie-1.3-'+i));
    const wrap=localBounds(object('play-net-tie-lashing-'+i+'-0-0'));
    assert.ok(Math.abs((tie.min.y+tie.max.y)/2-y)<1e-6);
    assert.ok(Math.abs(tie.max.z-6.06)<1e-6 && Math.abs(tie.min.z-5.86)<1e-6);
    assert.ok(wrap.min.z<tie.min.z && wrap.max.z>=tie.max.z-1e-6);
    assert.ok(Math.abs(wrap.min.y-tie.min.y)<.022);
    const top=navigation.floors.find(f=>f.id==='play-net-tie-top-'+i).z;
    assert.ok(Math.abs(top-tie.max.z)<1e-6);
  }
  for(const side of [0,1]){
    const stile=localBounds(object('play-ladder-stile-'+side));
    assert.ok(stile.min.z>data.levels.upper+.10 && stile.max.z>6.06+.6);
    assert.ok(stile.min.y>5.87 && stile.max.y<5.95);
    assert.ok(stile.max.x-stile.min.x<.07,'vertical stile');
    for(let i=0;i<3;i++)assert.ok(Math.abs(localBounds(object('play-ladder-wall-plate-'+side+'-'+i)).min.y-5.78)<1e-6);
  }
  const valveBox=localBounds(object('hrv-pokoj-2-bezel'));
  for(const part of group.children.filter(p=>p.name.startsWith('play-ladder-')))
    assert(!valveBox.intersectsBox(localBounds(part)),part.name+' clears the supply terminal');
  assert.ok(Math.abs(object('play-ladder-rung-10').position.z-6.06)<1e-6);
  const wallBearing=localToWorld([3.85,4.78]).map((v,k)=>v-localToWorld([3.85,5.78])[k]);
  assert(wallBearing[0]<-.70 && wallBearing[1]>.68,'Bars are on the geographic NW wall');
  const deckParts=group.children.filter(o=>/^(play-net-|bedroom-collar-tie-1.3)/.test(o.name));
  for(let x=3.42;x<=4.22;x+=.08)for(let y=5.80;y<=6.47;y+=.07){
    const ray=new THREE.Raycaster(new THREE.Vector3(...localToWorld([x,y,5.80])),new THREE.Vector3(0,0,1),0,.42);
    assert.equal(ray.intersectObjects(deckParts).length,0,'Clear opening at '+[x,y]);
  }
  for(const [id,expected] of [
    ['entry-left',[2.58,5.78,3.40,6.70]],['entry-right',[4.24,5.78,4.77,6.70]],
    ['middle',[2.58,6.78,4.77,7.44]],['back',[2.58,7.52,4.65,9.23]],
    ['core-front',[4.65,7.52,4.77,8.33]],['core-rear',[4.65,8.59,4.77,9.23]],['end',[2.58,9.31,4.77,10.10]]
  ]){
    const weave=object('play-net-woven-bed-'+id);
    weave.computeBoundingBox();
    const {min,max}=weave.boundingBox;
    for(const [i,value] of [min.x,min.y,max.x,max.y].entries())assert(Math.abs(value-expected[i])<.008,id+' woven edge '+i);
    const floor=navigation.floors.find(f=>f.id==='play-net-bed-'+id);
    for(const [i,xy] of [[expected[0],expected[1]],[expected[2],expected[1]],[expected[2],expected[3]],[expected[0],expected[3]]].entries()){
      const [x,y]=localToWorld(xy);
      assert(Math.hypot(floor.ring[i][0]-x,floor.ring[i][1]-y)<1e-6);
    }
  }
  const enclosure=[object('u-bath-room2'),object('u-room2-hall'),object('u-room2-void'),...lining];
  for(const [start,end] of [
    ...[5.80,6.78,7.72,8.74,9.62,10.16].flatMap(y=>[[[3.0,y],[2.58,y]],[[4.30,y],[4.77,y]]]),
    ...[2.60,3.35,4.20,4.73].flatMap(x=>[[[x,6.1],[x,5.78]],[[x,9.86],[x,10.18]]])
  ]){
    const origin=new THREE.Vector3(...localToWorld([...start,6.06]));
    const direction=new THREE.Vector3(...localToWorld([...end,6.06])).sub(origin),distance=direction.length();
    const hit=new THREE.Raycaster(origin,direction.normalize(),0,distance+.015).intersectObjects(enclosure)[0];
    assert(hit && Math.abs(hit.distance-distance)<1e-5,'Finished enclosure at '+end);
  }
});

test('the wall bars lead from the entrance through the opening onto the net and safely back', () => {
  const merged=mergeInteriorNavigation([{parcel:'193',navigation}]);
  const motion=createWalkMotion(createWalkCollision([]),merged);
  motion.reset(navigation.entry);
  follow(motion,stairs);
  const approach=[[5.6,8.6],[5.6,7.39],[3.48,7.39],[3.48,6.12]];
  follow(motion,approach,3.2);
  assert.ok(motion.togglePosture('crouching'));
  const climb=[[3.86,6.12,4.63],[4.24,6.12,6.06],[4.38,6.12,6.06],[4.38,7.0,6.06],[4.03,9.70,6.06]];
  follow(motion,climb);
  assert.equal(motion.togglePosture('crouching'),false);
  const target=localToWorld([4.03,10.65]),start=motion.getState().position;
  motion.move(1,0,1,Math.atan2(target[0]-start[0],target[1]-start[1]));
  const stopped=motion.getState(),edge=localToWorld([4.03,10.18]);
  assert.ok(Math.abs(Math.hypot(stopped.position[0]-edge[0],stopped.position[1]-edge[1])-.28)<1e-5);
  assert.ok(Math.abs(stopped.floorHeightM-6.06)<1e-6);
  follow(motion,[...climb].reverse());
  follow(motion,[...approach].reverse(),3.2);
  assert.ok(motion.togglePosture('crouching'));
  follow(motion,[[8.7,8.6]],3.2);
  follow(motion,[...stairs].reverse());
});
