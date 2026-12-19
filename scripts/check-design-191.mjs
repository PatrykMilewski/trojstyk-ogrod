import assert from 'node:assert/strict';
import {statSync} from 'node:fs';
import test from 'node:test';
import {runInNewContext} from 'node:vm';

import {source as site, garden, house, load, neighbors, read, section, THREE} from './model-191-fixture.mjs';

const {addIconInterior}=await load(await read('../src/model/interior.js'));
const {addStodola191Interior,createPergolaFabric191}=await load(await read('../src/model/stodola-191.js'));
const {addStodola2191Interior,createPergolaFabric191Stodola2,buildHouse191Stodola2}=await load(await read('../src/model/stodola2-191.js'));
const {cutRoofGeometry,roofWindowOpenings,iconPlanPoint}=await load(await read('../src/model/roof-windows.js'));
const {createWalkCollision}=await load(await read('../src/model/walk.js'));
const {addFelicje191Model,createFelicje191Frame,FELICJE_191_SPEC}=await load(await read('../src/model/felicje-191.js'));
const {addFelicjeAdaptacja191Model}=await load(await read('../src/model/felicje-adaptacja-191.js'));
const interiorData=JSON.parse(await read('../trzy-domy-3d/interior-data.json'));
const stodola191InteriorData=JSON.parse(await read('../trzy-domy-3d/stodola-191-data.json'));
const scene=new THREE.Scene();
const buildHouse=runInNewContext(section('function buildHouse191Stodola','const model191=')+'\nbuildHouse191Stodola');
const stodola191=buildHouse(house,neighbors);
const openings=roofWindowOpenings({...house,metadata:stodola191.metadata},{houses:[]});
const interior=runInNewContext(section('const interior191Stodola=','interior191Stodola.group.visible=false;')+'\ninterior191Stodola',{
 THREE,scene,stodola191,stodola191InteriorData,addStodola191Interior,cutRoofGeometry,stodola191RoofOpenings:openings,
 addIconGarage:undefined,joinIconStorySurfaces:undefined
});
const inside=runInNewContext(section('function inside(p,ring)','\n')+'\ninside');
const model191=neighbors.houses.find(h=>h.parcel==='191');
const {felicje191GroundRing,stodola191GroundRing}=runInNewContext(
 section('const stodola191GroundRing=','for(const [id,geometry] of Object.entries(neighbors.parcels)')+
 '\n({felicje191GroundRing,stodola191GroundRing})',{model191,stodola191,FELICJE_191_SPEC,createFelicje191Frame});
const driveway=neighbors.surfaces.find(item=>item.parcel==='191'&&item.kind==='driveway');
const stodola2191=buildHouse191Stodola2(stodola191);
const {stodola191DrivewayPts,yaris191StodolaPose,terrace191Mesh,terrace191StodolaMesh,terrace191StodolaRing,terrace191Stodola2Ring}=runInNewContext(
 section('let driveway191FelicjeMesh=','region(plot.terrace,')+
 '\n({stodola191DrivewayPts,yaris191StodolaPose,terrace191Mesh,terrace191StodolaMesh,terrace191StodolaRing,terrace191Stodola2Ring})',
 {iconPlanPoint,stodola191,stodola2191,neighbors,region(){},surface:()=>new THREE.Group()});

test('the rotated Stodoła has eight clear sightlines through the finished attic lining',()=>{
 interior.group.updateMatrixWorld(true);
 const lining=interior.group.children.filter(mesh=>mesh.name.startsWith('interior-roof-lining-'));
 assert.ok(lining.length);
 assert.equal(openings.length,8);
 for(const {center:[x,y,z],id} of openings){
  const ray=new THREE.Raycaster(new THREE.Vector3(x,y,z-1),new THREE.Vector3(0,0,1),0,2);
  assert.equal(ray.intersectObjects(lining,false).length,0,id);
 }
});

test('Stodoła walkers pass through removed furniture and meet the replacement footprints',()=>{
 const blockers=()=>interior.navigation.obstacles;
 const world=(x,y)=>interior.localToWorld([x,y]).slice(0,2);
 const hiddenPouf=world(6.84,6.90);
 const collides=(point,list)=>createWalkCollision(list,.01).blocked(point);
 const pouf=blockers().find(o=>o.id==='furniture-entry-pouf');
 assert.ok(collides(hiddenPouf,[pouf]));
 const source=section('const stodolaFurniturePlacements=','// Stylizacja wnętrza Stodoły')+
  section(' const hideIds=new Set',' const clonedMats=') + '\nreplaceStodolaFurnitureObstacles(interior191Stodola,hideIds);';
 runInNewContext(source,{interior191Stodola:interior});
 assert.equal(collides(hiddenPouf,blockers().filter(o=>o.maxZ>.25&&o.minZ<1.7)),false);
 assert.equal(blockers().some(o=>['furniture-office-desk-window','sofa-guest-1-legs','furniture-master-pug-bed'].includes(o.id)),false);
 const table=blockers().find(o=>o.id==='stodola-furniture-dining-table');
 assert.ok(collides(world(6.1,15.11),[table]));
 assert.equal(collides(world(6.68,14.30),[table]),false);
 assert.ok(collides(world(12.78,11.72),[blockers().find(o=>o.id==='stodola-furniture-office-desk')]));
});

test('design changes keep the selector, house navigation, shelter and terrace in sync',()=>{
 const group=()=>new THREE.Group();
 const model=()=>({group:group(),shellGroup:group(),roofWindowsGroup:group(),navigation:{floors:[]}});
 const felicje=addFelicje191Model({THREE,scene:new THREE.Scene(),house:model191});
 const originalMaterial=new THREE.MeshStandardMaterial({color:'#c4ad98'});
 const terrace191Mesh={material:originalMaterial,visible:true};
 const terrace191StodolaMesh={visible:false};
 const select={options:['felicje','felicje-adaptacja','stodola'].map(value=>({value}))};
 const binSite={ramps:[{}],floors:[{id:'bin-shelter-floor',z:0,ring:[[0,0],[0,1],[1,1],[1,0]]}]};
 let lastSources=[];
 const context={THREE,inside,switchConcept191(){},loadFelicjeVariant(){},loadFirstStodola(){},interior:model(),interior191:felicje,interior191Felicje:felicje,interior191Adapt:model(),
  interior191Stodola:interior,florydaInterior:model(),choose191Design:select,terrace191Mesh,terrace191StodolaMesh,
  binSite,binShelter:{ceilingHeight:()=>1.9},renderer:{shadowMap:{}},requestDraw(){},ensureStodolaFurniture(){},
  mapLayers:{setParcelFootprint(ring){this.footprint=ring;}},felicje191GroundRing,stodola191GroundRing,
  walk:{setInteriors:sources=>{lastSources=sources;}},stodola191RoofLines:[]};
 for(const id of ['house191FelicjeGroup','felicje191RoofWindows','garage191TeslaGroup','driveway191YarisGroup',
  'fence191StreetGroup','fence191FrontGroup','fence191OpenGroup','fence191StodolaOpenGroup','house191StodolaGroup',
  'parcelGrass191Felicje','parcelGrass191Stodola','driveway191FelicjeMesh','driveway191StodolaMesh','stodola191RoofWindows',
  'felicje191Lawn','stodola191Lawn']){
  context[id]=group();
 }
 const setup=section('const interiorsWith191=','depthGuard=createOrbitDepthGuard')+
  section('let active191Design;','choose191Design.addEventListener')+
  '\n({set191Design,insideHome:point=>insideHouseFloor(walkableInteriors,point)})';
 const {set191Design,insideHome}=runInNewContext(setup,context);
 const main=felicje.frame.toWorld(7.5,7.5),porch=felicje.frame.toWorld(6.0,15.0);
 for(const [value,expected] of [[null,'stodola'],['felicje','felicje'],['felicje-adaptacja','felicje-adaptacja'],['unknown','stodola']]){
  set191Design(value);
  assert.equal(select.value,expected);
  const active=expected==='stodola'?interior:expected==='felicje'?felicje:context.interior191Adapt;
  assert.equal(lastSources.find(s=>s.parcel==='191').navigation,active.navigation);
  assert.equal(lastSources.find(s=>s.parcel==='shelter-approach').navigation.ramps,binSite.ramps);
  assert.equal(context.house191StodolaGroup.visible,expected==='stodola');
  assert.equal(context.stodola191Lawn.visible,expected==='stodola');
  assert.equal(context.mapLayers.footprint,expected==='stodola'?stodola191GroundRing:felicje191GroundRing);
  assert.equal(terrace191Mesh.visible,expected!=='stodola');
  assert.equal(terrace191StodolaMesh.visible,expected==='stodola');
  if(expected==='felicje'){
   assert.equal(insideHome(main),true);
   assert.equal(insideHome(porch),false);
   assert.equal(insideHome([.5,.5]),false);
  }
 }
 // Verify stodola2 becomes the startup default when registered in choose191Design
 const s2Select={options:['felicje','felicje-adaptacja','stodola','stodola2'].map(value=>({value}))};
 const s2Model=model();
 const s2Ctx={...context,choose191Design:s2Select,interior191Stodola2:s2Model,stodola2191GroundRing:[[]],ensureStodola2Furniture(){}};
 const {set191Design:setWithS2}=runInNewContext(setup,s2Ctx);
 setWithS2(null);
 assert.equal(s2Select.value,'stodola2');
});

test('Stodoła modules face SE and SW, supported by roof clear of skylights',()=>{
 interior.group.updateMatrixWorld(true);
 const frames=interior.group.getObjectByName('pv-module-frames');
 const counts={SE:0,SW:0};
 const roofs=stodola191.meshes.filter(p=>p.kind==='roof').map(part=>{
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(part.vertices.flat(),3));
  g.setIndex(part.faces.flatMap(f=>f.slice(1,-1).flatMap((_,i)=>[f[0],f[i+1],f[i+2]])));
  return new THREE.Mesh(cutRoofGeometry(THREE,g,openings),new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));
 });
 const transform=new THREE.Matrix4();
 for(let i=0;i<frames.count;i++){
  frames.getMatrixAt(i,transform);transform.premultiply(frames.matrixWorld);
  const normal=new THREE.Vector3(0,0,1).transformDirection(transform);
  const azimuth=(Math.atan2(normal.x,normal.y)*180/Math.PI+360)%360;
  const face=azimuth<180?'SE':'SW';
  assert(Math.abs(azimuth-(face==='SE'?133.5312:223.5312))<.001);counts[face]++;
  for(const x of [-.567,0,.567])for(const y of [-.9805,0,.9805]){
   const p=new THREE.Vector3(x,y,-.015).applyMatrix4(transform);
   const hit=new THREE.Raycaster(p,normal.clone().negate(),0,.13).intersectObjects(roofs,false)[0];
   assert(hit&&Math.abs(hit.distance-.09)<.001,'Panel backing must be 9 cm over solid roof');
  }
 }
 assert.deepEqual(counts,{SE:12,SW:8});
});

test('each driveway reaches its garage and road edge with room for the Yaris',()=>{
 const frame=createFelicje191Frame(model191);
 const [a,b,c,d]=driveway.geometry.coordinates[0].map(p=>frame.worldToCat(p));
 assert.ok(a[0]<9.21&&b[0]>14.21&&Math.abs(a[1]-17.50)<.001&&Math.abs(b[1]-17.50)<.001);
 assert.ok(Math.abs(b[0]-c[0])<.001&&Math.abs(a[0]-d[0])<.001);
 assert.ok(Math.abs(c[1]-22.50)<.001&&Math.abs(d[1]-22.50)<.001);
 const {gA,gB,r1,r2,rA,rB}=stodola191DrivewayPts;
 const [start,end]=[gA,gB].map(p=>new THREE.Vector3(...p,0).applyMatrix4(interior.group.matrix.clone().invert()));
 const opening=interiorData.facades.find(f=>f.id==='facade-garage').openings[0];
 assert.ok(start.x<opening.start&&end.x>opening.end&&Math.abs(start.y)<.001&&Math.abs(end.y)<.001);
 const edge=new THREE.Line3(new THREE.Vector3(...rA,0),new THREE.Vector3(...rB,0));
 const alongGate=new THREE.Vector2(gB[0]-gA[0],gB[1]-gA[1]).normalize();
 for(const [garage,road] of [[gA,r1],[gB,r2]]){
  const p=new THREE.Vector3(...road,0);
  assert(edge.closestPointToPoint(p,true,new THREE.Vector3()).distanceTo(p)<.001);
  const side=new THREE.Vector2(road[0]-garage[0],road[1]-garage[1]);
  assert.ok(side.length()>5&&Math.abs(side.dot(alongGate))<.001);
 }
 const car=neighbors.cars.find(c=>c.id==='car-191-0');
 for(const [center,angle,ring] of [[car.position,car.angleRad,driveway.geometry.coordinates[0]],
  [yaris191StodolaPose.pos,yaris191StodolaPose.angle,[gA,gB,r2,r1]]]){
  for(const x of [-3.95/2,3.95/2])for(const y of [-2.076/2,2.076/2])
   assert.ok(inside([center[0]+x*Math.cos(angle)-y*Math.sin(angle),center[1]+x*Math.sin(angle)+y*Math.cos(angle)],ring));
 }
});

test('lawn tufts stay clear of the active house, driveway and terrace',async()=>{
 const {createLawnDetail}=await load(await read('../src/model/lawn-detail.js'));
 const {felicje191Lawn,stodola191Lawn,stodola191DrivewayRing}=runInNewContext(
  section('const lawnDetails=createLawnDetail','const newTrees=')+'\n({felicje191Lawn,stodola191Lawn,stodola191DrivewayRing})',
  {THREE,createLawnDetail,plantingContext:garden,neighbors,plot:site.variants.find(p=>p.id==='aktualny'),
   lawnExclusions:[],felicje191GroundRing,stodola191GroundRing,stodola191DrivewayPts,terrace191StodolaRing,scene:new THREE.Scene()});
 const originalTerrace=neighbors.surfaces.find(item=>item.parcel==='191'&&item.kind==='terrace').geometry.coordinates[0];
 const area=Math.abs(THREE.ShapeUtils.area(terrace191StodolaRing.map(([x,y])=>new THREE.Vector2(x,y))));
 assert.ok(Math.abs(area-58.6932)<.001,'The extended terrace with east office-exit walkway covers 58.6932 m²');
 const area2=Math.abs(THREE.ShapeUtils.area(terrace191Stodola2Ring.map(([x,y])=>new THREE.Vector2(x,y))));
 assert.ok(Math.abs(area2-56.1732)<.001,'The extended Stodoła 2 terrace with east office-exit walkway covers 56.1732 m²');
 const parcel191=neighbors.parcels['191'].coordinates[0];
 for(const [label,ring,meta,pts] of [
  ['Stodoła',terrace191StodolaRing,stodola191.metadata,[[15.14,10.50],[15.14,8.80]]],
  ['Stodoła 2',terrace191Stodola2Ring,stodola2191.metadata,[[15.84,10.50],[15.84,8.80]]],
 ]){
  for(const vertex of ring)assert.ok(inside(vertex,parcel191),label+': terrace vertex must lie inside parcel 191');
  for(const [x,y] of pts){
   const wp=iconPlanPoint(meta,x,y,0).slice(0,2);
   assert.ok(inside(wp,ring),`${label}: east office-exit walkway must cover (${x}, ${y})`);
  }
 }
 assert.equal(terrace191StodolaMesh.name,'surface-travertine');
 for(const [group,footprint,apron,terrace] of [
  [felicje191Lawn,felicje191GroundRing,driveway.geometry.coordinates[0],originalTerrace],
  [stodola191Lawn,stodola191GroundRing,stodola191DrivewayRing,terrace191StodolaRing]]) {
  assert.ok(group.children.length);
  const transform=new THREE.Matrix4();
  for(const tile of group.children)for(let i=0;i<tile.count;i++){
   tile.getMatrixAt(i,transform);const point=transform.elements.slice(12,14);
   assert.ok(!inside(point,footprint)&&!inside(point,apron)&&!inside(point,terrace));
  }
 }
});

test('switching the design cuts every map background and utility overlay to its true footprint',async()=>{
 const {mapGroundGeometry}=await load(await read('../src/model/ground-surfaces.js'));
 const setupMaps=runInNewContext((await read('../src/model/map-tiles.js'))+'\n'+(await read('../src/model/map-layers.js'))+'\nsetupMapLayers',{mapGroundGeometry});
 const scene=new THREE.Scene();
 for(const id of ['41','192'])for(const kind of ['grass','soil']){
  const mesh=new THREE.Group();mesh.name='context-'+kind+'-'+id;scene.add(mesh);
 }
 const bounds=[-180,-180,180,180];
 const map=await setupMaps({THREE:{...THREE,TextureLoader:class {load(url,ready){ready(new THREE.Texture());}}},
  scene,requestDraw(){},container:{querySelector:()=>({addEventListener(){}})},data:{assets:{},utilityCenter:[0,0],
  utilityRadiusM:150,orthoBounds:bounds,heightBounds:bounds,utilityBounds:bounds},designParcel:neighbors.parcels['191'].coordinates[0]});
 const allLayers=[map.meshes.plain,map.meshes.ortho,map.meshes.height,map.meshes.water,map.meshes.electricity];
 const exclusive=[felicje191GroundRing,stodola191GroundRing].map((ring,i)=>{
  const other=i===0?stodola191GroundRing:felicje191GroundRing;
  for(let x=24;x<54;x+=.25)for(let y=-12;y<22;y+=.25){
   if(inside([x,y],ring)&&!inside([x,y],other))return [x,y];
  }
  assert.fail('The two houses should have distinct footprints');
 });
 const sample=(mesh,[x,y])=>new THREE.Raycaster(new THREE.Vector3(x,y,1),new THREE.Vector3(0,0,-1)).intersectObject(mesh,true).length;
 for(const [i,ring] of [felicje191GroundRing,stodola191GroundRing,felicje191GroundRing].entries()){
  map.setParcelFootprint(ring);scene.updateMatrixWorld(true);
  for(const mesh of allLayers){
   assert.equal(sample(mesh,exclusive[i%2]),0,mesh.name+' must not cover the visible house');
   assert.ok(sample(mesh,exclusive[(i+1)%2])>0,mesh.name+' continues through the unused footprint');
  }
 }
});

test('constructing Stodoła /191 uses isolated module/data and preserves /193 house & garden piers',async()=>{
 assert.equal(await read('../src/model/stodola-191.js'),await read('../trzy-domy-3d/stodola-191.js'));
 assert.equal(await read('../src/model/stodola2-191.js'),await read('../trzy-domy-3d/stodola2-191.js'));
 assert.equal(await read('../src/model/felicje-191.js'),await read('../trzy-domy-3d/felicje-191.js'));
 assert.equal(await read('../src/model/felicje-adaptacja-191.js'),await read('../trzy-domy-3d/felicje-adaptacja-191.js'));
 assert.notEqual(stodola191InteriorData,interiorData);
 const stodola2Data=JSON.parse(await read('../trzy-domy-3d/stodola2-191-data.json'));
 assert.equal(stodola2Data.exterior.ground[3][0],15.34);
 assert.equal(stodola2Data.exterior.ground[3][1],3.51);
 assert.equal(stodola2Data.exterior.ground[6][0],9.2);
 assert.equal(stodola2Data.exterior.ground[6][1],16.59);
 const stodola2House=buildHouse191Stodola2(stodola191);
 const stodola2Scene=new THREE.Scene();
 const stodola2Built=addStodola2191Interior({THREE,scene:stodola2Scene,house:stodola2House,data:stodola2Data});
 const pergola2=createPergolaFabric191Stodola2(THREE,stodola2Built.group,()=>()=>false);
 assert.equal(stodola2Built.group.name,'stodola2-191-interior');
 assert.equal(pergola2.group.name,'pergola-fabric-191-stodola2');
 // Automated wall-anchoring & furniture-integrity verification for Stodoła2
 stodola2Built.group.updateMatrixWorld(true);
 const inv2=stodola2Built.group.matrix.clone().invert();
 const localBox=name=>{
  const obj=stodola2Built.group.getObjectByName(name);
  assert.ok(obj,'Expected mesh '+name+' in Stodoła2');
  obj.geometry.computeBoundingBox();
  return obj.geometry.boundingBox.clone().applyMatrix4(obj.matrixWorld.clone().premultiply(inv2));
 };
 const bathLeft=stodola2Data.walls.find(w=>w.id==='bath-left');
 const bathLeftFace=bathLeft.a[0]-bathLeft.thickness/2;
 const privDress=stodola2Data.walls.find(w=>w.id==='u-private-dressing');
 const privDressFace=privDress.a[0]-privDress.thickness/2;
 const privLeft=stodola2Data.walls.find(w=>w.id==='u-laundry-private');
 const privLeftFace=privLeft.a[0]+privLeft.thickness/2;
 const garageHall=stodola2Data.walls.find(w=>w.id==='garage-hall');
 const garageHallFace=garageHall.a[0]+garageHall.thickness/2;
 assert.ok(Math.abs(localBox('entry-full-mirror-glass').max.x-bathLeftFace)<=.03,'entry mirror must sit flush on bath-left wall');
 assert.ok(Math.abs(localBox('entry-print-frame').max.x-bathLeftFace)<=.03,'entry artwork frame must sit flush on bath-left wall');
 assert.ok(Math.abs(localBox('light-fixture-mood-entry-mount').max.x-bathLeftFace)<=.03,'entry sconce must sit flush on bath-left wall');
 assert.ok(Math.abs(localBox('entry-leash-rail').min.x-garageHallFace)<=.02,'entry leash rail must sit flush on garage-hall wall');
 const hookStem=stodola2Built.group.children.find(o=>o.name.startsWith('entry-hook-stem-'));
 assert.ok(hookStem&&Math.abs(localBox(hookStem.name).min.x-garageHallFace)<=.06,'entry hook stems must anchor to garage-hall wall');
 assert.ok(Math.abs(localBox('bath-private-vanity-mirror').max.x-privDressFace)<=.05,'private bath mirror must sit flush on u-private-dressing wall');
 assert.ok(Math.abs(localBox('light-fixture-mood-private-basins-mount').max.x-privDressFace)<=.03,'private bath sconce must sit flush on u-private-dressing wall');
 assert.ok(Math.abs(localBox('bath-private-towel-bar').min.x-privLeftFace)<=.10,'private bath towel bar must sit on u-laundry-private wall');
 // Rigid furniture dimensions: sofa, dining table, entry console and office desk keep exact metric sizes
 for(const id of ['sofa','dining-table','entry-console','office-desk','master-bed']){
  const f1=stodola191InteriorData.furniture.find(f=>f.id===id);
  const f2=stodola2Data.furniture.find(f=>f.id===id);
  assert.ok(Math.abs((f2.box[2]-f2.box[0])-(f1.box[2]-f1.box[0]))<1e-3,id+' width must stay unstretched');
  assert.ok(Math.abs((f2.box[3]-f2.box[1])-(f1.box[3]-f1.box[1]))<1e-3,id+' depth must stay unstretched');
 }
 const console2=stodola2Data.furniture.find(f=>f.id==='entry-console');
 assert.ok(Math.abs(console2.box[2]-bathLeftFace)<=.02,'entry-console must be anchored flush to bath-left wall');
 const kWall=stodola2Data.walls.find(w=>w.id==='kitchen-back');
 const kPantry=stodola2Data.furniture.find(f=>f.id==='kitchen-pantry');
 const kBack=stodola2Data.furniture.find(f=>f.id==='kitchen-back');
 const kTall=stodola2Data.furniture.find(f=>f.id==='kitchen-tall');
 const kSink=stodola2Data.furniture.find(f=>f.id==='kitchen-sink');
 assert.ok(Math.abs(kBack.box[0]-kPantry.box[2])<=.005,'kitchen-back counter must touch pantry door without gap');
 assert.ok(Math.abs(kBack.box[2]-kTall.box[0])<=.005,'kitchen-back counter must touch tall fridge tower without gap');
 assert.ok(Math.abs(kTall.box[2]-kWall.b[0])<=.005,'kitchen-tall must sit flush at kitchen wall corner');
 assert.ok(kSink.box[0]>kBack.box[0]+.2&&kSink.box[2]<kBack.box[2]-.2,'kitchen-sink must sit cleanly inside kitchen-back counter');
 const adaptScene=new THREE.Scene();
 const adaptModel=addFelicjeAdaptacja191Model({THREE,scene:adaptScene,house:model191});
 assert.ok(adaptModel.shellGroup.children.length>0);
 const site=new THREE.Scene();
 const siding=new THREE.MeshStandardMaterial({color:'#343b35',side:THREE.DoubleSide});
 const piers=house.meshes.filter(part=>/^garden-pier-\d+-wall-\d+$/.test(part.id)).map(spec=>{
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(spec.vertices.flat(),3));
  const mesh=new THREE.Mesh(geometry,siding);
  mesh.name=spec.id;site.add(mesh);
  return mesh;
 });
 assert.equal(piers.length,8);
 const house193=addIconInterior({THREE,scene:site,house,data:interiorData});
 const original=piers.map(m=>({geometry:m.geometry,materials:m.material}));
 const house191=addStodola191Interior({THREE,scene:site,house:stodola191,data:stodola191InteriorData,parcel:'191',facadeColor:'#c8b28d',includeOutdoorEquipment:false,includeSiteEquipment:false});
 const pergola191=createPergolaFabric191(THREE,house191.group,()=>()=>false);
 assert.equal(house193.group.name,'icon-193-interior');
 assert.equal(house191.group.name,'stodola-191-interior');
 assert.equal(pergola191.group.name,'pergola-fabric-191');
 for(const [i,pier] of piers.entries()){
  assert.ok(pier.material.every(material=>material.isMaterial),pier.name+' has a drawable material for every face group');
  assert.equal(pier.material[1],siding);
  assert.equal(pier.material,original[i].materials);
  assert.equal(pier.geometry,original[i].geometry);
 }
});

test('Stodoła2 vestibule walls connect cleanly and vestibule furniture has zero collisions',async()=>{
 const stodola2Data=JSON.parse(await read('../trzy-domy-3d/stodola2-191-data.json'));
 const wall=id=>stodola2Data.walls.find(w=>w.id===id);
 const screen=wall('vestibule-screen'),hallFront=wall('hall-front'),bathLeft=wall('bath-left'),
  garageHall=wall('garage-hall'),garageRet=wall('garage-hall-return');
 const retFace=garageRet.a[0]+garageRet.thickness/2;
 const bathFace=bathLeft.a[0]-bathLeft.thickness/2;
 assert.ok(Math.abs(screen.a[0]-retFace)<=.02,'vestibule-screen left edge must connect to garage-hall-return');
 assert.ok(Math.abs(screen.b[0]-bathFace)<=.02,'vestibule-screen right edge must connect to bath-left');
 assert.ok(Math.abs(screen.a[1]-hallFront.a[1])<=.01,'vestibule-screen must align in Y with hall-front');
 assert.ok(Math.abs(screen.b[1]-hallFront.a[1])<=.01,'vestibule-screen must be straight and aligned with hall-front');
 assert.ok(Math.abs(garageHall.b[1]-garageRet.a[1])<=.01,'garage-hall and garage-hall-return must meet without gap');

 const stodola2House=buildHouse191Stodola2(stodola191);
 const built=addStodola2191Interior({THREE,scene:new THREE.Scene(),house:stodola2House,data:stodola2Data});
 built.group.updateMatrixWorld(true);
 const mirrorGlass=built.group.getObjectByName('entry-full-mirror-glass');
 assert.ok(mirrorGlass);
 // Mirror oak frame outer span along Y is glass width (0.50) + 2*0.042 = 0.584 m
 const mirrorBox=[bathFace-.05,mirrorGlass.position.y-.292,bathFace,mirrorGlass.position.y+.292];
 const consoleItem=stodola2Data.furniture.find(f=>f.id==='entry-console');
 assert.ok(consoleItem.box[1]-mirrorBox[3]>=.15,'entry-console must have >=15 cm clearance from vestibule mirror frame');
 assert.ok(consoleItem.box[3]<=screen.a[1]-screen.thickness/2-.05,'entry-console must clear vestibule-screen');

 // 2D AABB collision check across all vestibule (0.6) furniture + mirror
 const overlaps=(a,b,eps=1e-3)=>a[0]<b[2]-eps&&a[2]>b[0]+eps&&a[1]<b[3]-eps&&a[3]>b[1]+eps;
 const vestItems=[
  ...stodola2Data.furniture.filter(f=>f.room==='0.6').map(f=>({id:f.id,box:f.box})),
  {id:'entry-full-mirror-with-frame',box:mirrorBox}
 ];
 for(let i=0;i<vestItems.length;i++){
  for(let j=i+1;j<vestItems.length;j++){
   assert.equal(overlaps(vestItems[i].box,vestItems[j].box),false,
    `Collision in vestibule 0.6 between ${vestItems[i].id} and ${vestItems[j].id}`);
  }
 }
});

test('both Stodoła /191 versions apply PR #1 styling (brown door, white switches, oak mirror, no art)',async()=>{
 const stodola2Data=JSON.parse(await read('../trzy-domy-3d/stodola2-191-data.json'));
 const s1=addStodola191Interior({THREE,scene:new THREE.Scene(),house:stodola191,data:stodola191InteriorData,parcel:'191',facadeColor:'#c8b28d',includeOutdoorEquipment:false,includeSiteEquipment:false});
 const s2=addStodola2191Interior({THREE,scene:new THREE.Scene(),house:buildHouse191Stodola2(stodola191),data:stodola2Data,parcel:'191',facadeColor:'#c8b28d',includeOutdoorEquipment:false,includeSiteEquipment:false});
 const styleSource=section('const stodolaFurniturePlacements=','function setupRobotVacuum(');
 runInNewContext(styleSource+'\nstyleFirstStodola();',{THREE,interior191Stodola:s1,interior191Stodola2:s2,stodola191InteriorData,stodola2191InteriorData:stodola2Data});

 for(const [label,model,data] of [['Stodoła',s1,stodola191InteriorData],['Stodoła2',s2,stodola2Data]]){
  let visibleArt=0,visibleWaveMirror=0,nonWhiteLoft=0,visibleOldPendants=0;
  model.group.traverse(o=>{
   const n=(o.name||'').toLowerCase();
   if((n.startsWith('wall-art-')||n==='entry-print-frame'||n==='entry-framed-monotype')&&o.visible)visibleArt++;
   if(n.startsWith('entry-full-mirror-frame-')&&o.visible)visibleWaveMirror++;
   if((n.startsWith('island-1-')||n.startsWith('island-2-')||n.startsWith('dining-lantern-')||
       n.startsWith('lounge-1-')||n.startsWith('lounge-2-')||n.startsWith('lounge-3-'))&&o.visible)visibleOldPendants++;
   if(o.isMesh&&n.startsWith('loft-fixture-')&&o.material?.name?.toLowerCase().includes('jlm loft')){
    if(o.material.color.getHexString()!=='f7f6f2')nonWhiteLoft++;
   }
  });
  assert.equal(visibleArt,0,label+': all framed art/prints must be hidden');
  assert.equal(visibleWaveMirror,0,label+': wavy blue mirror frame must be hidden');
  assert.equal(visibleOldPendants,0,label+': old duplicate island/dining/lounge pendants must be hidden');
  assert.equal(nonWhiteLoft,0,label+': all switches/sockets must be plain white');
  const attic=data.atticSection||{};
  const roofSpan=attic.halfSpanM??data.void.box[2]/2;
  const roofTan=Math.tan((attic.pitchDeg??45)*Math.PI/180);
  const roofRidgeZ=data.levels.upper+(attic.kneeClearHeightM??0.78)+(roofSpan-(attic.eaveToFinishedWallFaceM??0.50))*roofTan;
  if(label==='Stodoła'){
   for(let i=0;i<3;i++){
    const rod=model.group.getObjectByName('island-globe-rod-'+i);
    const canopy=model.group.getObjectByName('island-globe-canopy-'+i);
    assert.ok(rod&&rod.visible,label+': island-globe-rod-'+i+' must exist and be visible');
    assert.ok(canopy&&canopy.visible,label+': island-globe-canopy-'+i+' must exist and be visible');
    const expectedRoofZ=roofRidgeZ-Math.abs(rod.position.x-roofSpan)*roofTan;
    const rodTop=rod.position.z+rod.geometry.parameters.height/2;
    assert.ok(rodTop>=expectedRoofZ&&rodTop>6.0,label+': island-globe-rod-'+i+' top ('+rodTop.toFixed(3)+') must reach pitched roof ceiling ('+expectedRoofZ.toFixed(3)+')');
    assert.ok(Math.abs(canopy.position.z-expectedRoofZ)<=0.02,label+': island-globe-canopy-'+i+' must sit at pitched roof ceiling');
   }
  }else{
   for(const [prefix,cnt,minTop] of [['kitchen-viz-dome',2,6.0],['dining-viz-dome',2,5.0]]){
    for(let i=0;i<cnt;i++){
     const rod=model.group.getObjectByName(prefix+'-rod-'+i);
     const canopy=model.group.getObjectByName(prefix+'-canopy-'+i);
     assert.ok(rod&&rod.visible,label+': '+prefix+'-rod-'+i+' must exist and be visible');
     assert.ok(canopy&&canopy.visible,label+': '+prefix+'-canopy-'+i+' must exist and be visible');
     const expectedRoofZ=roofRidgeZ-Math.abs(rod.position.x-roofSpan)*roofTan;
     const rodTop=rod.position.z+rod.geometry.parameters.height/2;
     assert.ok(rodTop>=expectedRoofZ&&rodTop>minTop,label+': '+prefix+'-rod-'+i+' top ('+rodTop.toFixed(3)+') must reach pitched roof ceiling ('+expectedRoofZ.toFixed(3)+')');
     assert.ok(Math.abs(canopy.position.z-expectedRoofZ)<=0.02,label+': '+prefix+'-canopy-'+i+' must sit at pitched roof ceiling');
    }
   }
  }
  const door=model.group.getObjectByName('entry-main-door-leaf');
  assert.ok(door,label+': front entrance door must exist');
  assert.equal(door.material.color.getHexString(),'5c402b',label+': front entrance door must be brown (#5c402b)');
  const glass=model.group.getObjectByName('entry-full-mirror-glass');
  const oakTop=model.group.getObjectByName('entry-oak-mirror-frame-top');
  assert.ok(oakTop&&oakTop.visible,label+': plain wooden oak mirror frame must exist');
  assert.ok(Math.abs(oakTop.position.y-glass.position.y)<.01,label+': oak mirror frame must align with mirror glass');
  for(const partName of ['kitchen-marble-backsplash','fireplace-corner-glass-front','fireplace-firewood-log','mezzanine-glass-balustrade']){
   assert.ok(model.group.getObjectByName(partName),label+': Steps 6-8 detail '+partName+' must exist');
  }
  if(label==='Stodoła'){
   for(const marblePart of ['kitchen-island-top','kitchen-back-top','kitchen-marble-backsplash']){
    const obj=model.group.getObjectByName(marblePart);
    assert.ok(obj&&obj.material,label+': '+marblePart+' must exist');
    assert.equal(obj.material.color.getHexString(),'f5efe6',label+': '+marblePart+' must share Calacatta Gold marble (#f5efe6)');
   }
  }else{
   for(const marblePart of ['kitchen-viz-island-top','kitchen-back-top']){
    const obj=model.group.getObjectByName(marblePart);
    assert.ok(obj&&obj.material&&obj.visible,label+': '+marblePart+' must exist and use Calacatta Gold marble');
    assert.equal(obj.material.color.getHexString(),'f5efe6',label+': '+marblePart+' must share Calacatta Gold marble (#f5efe6)');
   }
   assert.equal(model.group.getObjectByName('kitchen-island-top')?.visible,false,label+': old rectangular kitchen-island-top must be hidden');
   const bsObj=model.group.getObjectByName('kitchen-marble-backsplash');
   assert.equal(bsObj?.userData?.finish,'cream-zellige',label+': backsplash uses cream zellige');
   assert.equal(bsObj?.material?.color?.getHexString(),'ece4d7',label+': backsplash is glossy cream zellige (#ece4d7)');
  }
  const filler=model.group.getObjectByName('office-under-stair-1-filler');
  const door0=model.group.getObjectByName('office-under-stair-1-door-0');
  assert.ok(filler&&filler.material&&filler.material.color.getHexString()==='ece4d7',label+': office slope filler must be uniform calm beige (#ece4d7)');
  assert.equal(filler.material.map,null,label+': office slope filler must not keep figured wallpaper map');
  assert.ok(door0&&door0.material&&door0.material.color.getHexString()==='ece4d7',label+': office under-stair doors must be uniform calm beige (#ece4d7)');
  assert.equal(door0.material.map,null,label+': office under-stair doors must not keep figured wallpaper map');
  for(const whitePart of ['bath-ground-wc-relief-glaze','bath-ground-plaster-vanity','bath-ground-plaster-shower','bath-ground-plaster-wc','ground-shower-tile-backing','bath-ground-cistern-wall']){
   const obj=model.group.getObjectByName(whitePart);
   assert.ok(obj&&obj.material,label+': bathroom 0.7 part '+whitePart+' must exist');
   assert.equal(obj.material.color.getHexString(),'f7f6f2',label+': '+whitePart+' must be white ceramic tile (#f7f6f2), not red/oxblood');
   assert.equal((obj.material.name||'').toLowerCase().includes('oxblood'),false,label+': '+whitePart+' must not retain oxblood name');
  }
  assert.equal(model.group.getObjectByName('bath-ground-ceiling')?.material?.color?.getHexString(),'f6f4ef',label+': bathroom 0.7 ceiling must be light (#f6f4ef)');
  assert.equal(model.group.getObjectByName('finish-0.7')?.material?.color?.getHexString(),'f3f1ec',label+': bathroom 0.7 floor must be white tile (#f3f1ec)');
  let visibleFireplaceColliders=0;
  model.group.traverse(o=>{
   const n=(o.name||'').toLowerCase();
   if((n.startsWith('living-sconce-')||n.startsWith('parlour-palm-')||n.startsWith('media-decor-'))&&o.visible)visibleFireplaceColliders++;
  });
  assert.equal(visibleFireplaceColliders,0,label+': built-in sconces, palm, and media decor near fireplace must be hidden');
 }
});

test('every furniture asset referenced in Stodoła and Stodoła2 exists on disk and noObstacle skips walkers',async()=>{
 const {readFileSync,statSync}=await import('node:fs');
 const yarisBuf=readFileSync(new URL('../trzy-domy-3d/models/toyota-yaris-mk3.glb',import.meta.url));
 const yarisGltf=JSON.parse(yarisBuf.slice(20,20+yarisBuf.readUInt32LE(12)).toString('utf8'));
 const yarisNodeNames=new Set((yarisGltf.nodes||[]).map(n=>n.name));
 const yarisMatNames=new Set((yarisGltf.materials||[]).map(m=>m.name));
 const yarisImgNames=new Set((yarisGltf.images||[]).map(im=>im.name));
 assert.ok(yarisNodeNames.has('JBC_MGLN_plate_F')&&yarisNodeNames.has('JBC_MGLN_plate_R'),'Yaris GLB must retain front & rear license plate nodes');
 assert.ok(yarisMatNames.has('license_plate_jbc_mgln')&&yarisImgNames.has('plate_jbc_mgln'),'Yaris GLB must retain license_plate_jbc_mgln material and plate_jbc_mgln texture');
 const {stodolaFurniturePlacements,stodola2FurniturePlacements,replaceStodolaFurnitureObstacles}=runInNewContext(
  section('const stodolaFurniturePlacements=','// Stylizacja wnętrza Stodoły')+
  '\n({stodolaFurniturePlacements,stodola2FurniturePlacements,replaceStodolaFurnitureObstacles})',
  {}
 );
 const base=new URL('../trzy-domy-3d/models/furniture/',import.meta.url);
 for(const [label,list,fpY] of [['Stodoła',stodolaFurniturePlacements,12.55],['Stodoła2',stodola2FurniturePlacements,12.25]]){
  assert.ok(list.length>=(label==='Stodoła'?15:12),label+' should include custom + CC0 furniture placements');
  const fpBox=[0.52,fpY-0.625,1.06,fpY+0.625];
  for(const item of list){
   const rel=item.asset.endsWith('.glb')?item.asset:`${item.asset}/${item.asset}_1k.gltf`;
   const stats=statSync(new URL(rel,base));
   assert.ok(stats.size>1024,`${label} ${item.id} (${rel}) must exist and be non-empty`);
   if(item.asset.startsWith('custom/')){
    assert.ok(stats.size<300*1024,`${label} ${rel} must stay under 300 KB`);
   }
   const [w,d]=item.size,[x,y]=item.position,yaw=item.yaw||0;
   const hx=Math.abs(Math.cos(yaw))*w/2+Math.abs(Math.sin(yaw))*d/2;
   const hy=Math.abs(Math.sin(yaw))*w/2+Math.abs(Math.cos(yaw))*d/2;
   const dx=Math.max(0,fpBox[0]-(x+hx),(x-hx)-fpBox[2]);
   const dy=Math.max(0,fpBox[1]-(y+hy),(y-hy)-fpBox[3]);
   const fpDist=Math.hypot(dx,dy);
   assert.ok(fpDist>=0.50,`${label} ${item.id} must keep >=0.50 m clearance from fireplace (got ${fpDist.toFixed(3)} m)`);
  }
 }
 // Verify noObstacle items (e.g. wave lamps, tabletop books/vases) never create walking obstacles
 const dummyInterior={localToWorld:([x,y])=>[x,y,0],navigation:{obstacles:[]}};
 replaceStodolaFurnitureObstacles(dummyInterior,new Set(),stodola2FurniturePlacements);
 const obstacleIds=new Set(dummyInterior.navigation.obstacles.map(o=>o.id));
 for(const item of stodola2FurniturePlacements){
  assert.equal(obstacleIds.has('stodola-furniture-'+item.id),!item.noObstacle,item.id+' obstacle flag');
 }
 // Verify Stodoła2 salon startup walk spawn [5.15, 12.15] is inside ground floor and clear of obstacles
 const s2Data=JSON.parse(await read('../trzy-domy-3d/stodola2-191-data.json'));
 const s2Built=addStodola2191Interior({THREE,scene:new THREE.Scene(),house:buildHouse191Stodola2(stodola191),data:s2Data,parcel:'191',facadeColor:'#c8b28d',includeOutdoorEquipment:false,includeSiteEquipment:false});
 const styleSource=section('const stodolaFurniturePlacements=','function setupRobotVacuum(');
 const s1=addStodola191Interior({THREE,scene:new THREE.Scene(),house:stodola191,data:stodola191InteriorData,parcel:'191',facadeColor:'#c8b28d',includeOutdoorEquipment:false,includeSiteEquipment:false});
 runInNewContext(styleSource+'\nstyleFirstStodola();',{THREE,interior191Stodola:s1,interior191Stodola2:s2Built,stodola191InteriorData,stodola2191InteriorData:s2Data});
 const salonEye=s2Built.localToWorld([5.15,12.15,0]).slice(0,2);
 const groundFloor=s2Built.navigation.floors.find(f=>f.id==='ground');
 assert.ok(groundFloor&&inside(salonEye,groundFloor.ring),'Stodoła2 startup salon spawn must lie on ground floor');
 const salonBlockers=s2Built.navigation.obstacles.filter(o=>o.maxZ>.25&&o.minZ<1.7);
 assert.equal(createWalkCollision(salonBlockers,.01).blocked(salonEye),false,'Stodoła2 startup salon spawn must be clear of furniture obstacles');

 // Verify Stodoła2 office 0.9 walls, window, and under-stair slopes align with zero gaps
 const go=s2Data.walls.find(w=>w.id==='guest-office');
 const gi=s2Data.walls.find(w=>w.id==='guest-inner');
 const r09=s2Data.rooms.find(r=>r.id==='0.9');
 const wingEnd=s2Data.facades.find(f=>f.id==='facade-wing-end');
 assert.ok(Math.abs(go.a[1]-9.32)<=.005,'guest-office wall must sit at y=9.32');
 assert.ok(Math.abs(gi.b[1]-(go.a[1]-go.thickness/2))<=.005,'guest-inner must meet guest-office south face with 0 gap');
 assert.ok(Math.abs(r09.box[1]-(go.a[1]+go.thickness/2))<=.005,'room 0.9 south edge must meet guest-office north face');
 assert.ok(wingEnd.a[1]+wingEnd.openings[1].start>=r09.box[1]-.001,'office window must not cut into guest-office wall');
 const underStair=[1,2,3,4].map(i=>s2Data.furniture.find(f=>f.id==='office-under-stair-'+i));
 assert.ok(Math.abs(underStair[0].box[1]-r09.box[1])<=.002,'office-under-stair-1 must start flush at room 0.9 south wall');
 for(let i=0;i<3;i++){
  assert.ok(Math.abs(underStair[i].box[3]-underStair[i+1].box[1])<=.002,'office under-stair cabinets must have 0 gap');
 }

 // Verify garage tool cabinet sits on the left wall (looking in from gate) and Tesla + Yaris fit side-by-side in both Stodoła versions
 const htmlText=await read('../trzy-domy-3d/standalone.html');
 for(const [label,data,teslaX,yarisX] of [['Stodoła',stodola191InteriorData,2.35,4.73],['Stodoła2',s2Data,2.40,5.05]]){
  const g01=data.rooms.find(r=>r.id==='0.1').box;
  const wb=data.garageFitout.workbench;
  assert.equal(wb.facing,'-x',label+': garage tool cabinet must face -X into garage from left wall');
  assert.ok(Math.abs(wb.footprint[2]-g01[2])<=0.01,label+': tool cabinet back must sit flush against left garage wall');
  assert.ok(wb.footprint[1]>=1.2&&wb.footprint[3]<=3.5,label+': tool cabinet Y span must clear garage front & vestibule door');
  const bikesMaxX=Math.max(...data.garageFitout.bikes.map(b=>b.center[0]+b.barWidth/2));
  const teslaMinX=teslaX-2.183963/2,teslaMaxX=teslaX+2.183963/2;
  const yarisMinX=yarisX-2.075574/2,yarisMaxX=yarisX+2.075574/2;
  assert.ok(teslaMinX-bikesMaxX>=0.20,label+': Tesla must clear bikes by >=0.20 m');
  assert.ok(yarisMinX-teslaMaxX>=0.20,label+': Yaris and Tesla must have >=0.20 m clearance between mirrors');
  assert.ok(wb.footprint[0]-yarisMaxX>=0.20,label+': Yaris must clear left-wall tool cabinet by >=0.20 m');
  assert.ok(htmlText.includes(`garagePose(${label==='Stodoła'?'stodola191':'stodola2191'}.metadata,${teslaX.toFixed(2)})`),label+': standalone.html must place Tesla at '+teslaX.toFixed(2));
  assert.ok(htmlText.includes(`garagePose(${label==='Stodoła'?'stodola191':'stodola2191'}.metadata,${yarisX.toFixed(2)})`),label+': standalone.html must place Yaris at '+yarisX.toFixed(2));
 }

 // Verify terrace balcony openable entrance (glass: false) is completely unobstructed for walking in from outside
 for(const [label,built,data] of [['Stodoła',s1,stodola191InteriorData],['Stodoła2',s2Built,s2Data]]){
  const ft=data.facades.find(f=>f.id==='facade-terrace');
  const op=ft.openings.find(o=>o.glass===false);
  const yMid=ft.a[1]+(op.start+op.end)/2;
  const col=createWalkCollision(built.navigation.obstacles.filter(o=>o.maxZ>.25&&o.minZ<1.7),0.22);
  for(const dx of [0.55,0.90,1.25]){
   const pt=built.localToWorld([ft.a[0]-dx,yMid,0]).slice(0,2);
   assert.equal(col.blocked(pt),false,`${label}: terrace balcony entry at dx=-${dx} must not be blocked by plant or furniture`);
  }
 }
});

test('office garden-exit patio door opens on approach in both Stodoła versions',async()=>{
 const s2Data=JSON.parse(await read('../trzy-domy-3d/stodola2-191-data.json'));
 const s1=addStodola191Interior({THREE,scene:new THREE.Scene(),house:stodola191,data:stodola191InteriorData,parcel:'191',facadeColor:'#c8b28d',includeOutdoorEquipment:false,includeSiteEquipment:false});
 const s2=addStodola2191Interior({THREE,scene:new THREE.Scene(),house:buildHouse191Stodola2(stodola191),data:s2Data,parcel:'191',facadeColor:'#c8b28d',includeOutdoorEquipment:false,includeSiteEquipment:false});
 for(const [label,built,data] of [['Stodoła',s1,stodola191InteriorData],['Stodoła2',s2,s2Data]]){
  const sash=built.group.getObjectByName('office-window-sash');
  assert.ok(sash,label+': office-window-sash must exist');
  assert.equal(sash.rotation.z,0,label+': office door starts closed');
  const wing=data.facades.find(f=>f.id==='facade-wing-end');
  const op=wing.openings[1];
  const doorMidY=wing.a[1]+op.start+(op.end-op.start)*0.75;
  const doorX=sash.position.x+0.025;
  const doorwayWorld=built.localToWorld([doorX,doorMidY,0]).slice(0,2);
  const barrier=built.navigation.obstacles.find(o=>o.id==='office-window-moving-barrier');
  assert.ok(createWalkCollision([barrier],.01).blocked(doorwayWorld),label+': closed door barrier must block threshold');

  const approach=new THREE.Vector3(...built.localToWorld([doorX-.45,doorMidY,1.65]));
  built.updateHallDoors(approach);
  assert.ok(sash.rotation.z>1.2,label+': office garden door must swing open on approach');
  assert.equal(createWalkCollision([barrier],.01).blocked(doorwayWorld),false,label+': open door barrier must clear threshold');

  built.updateHallDoors(null);
  assert.equal(sash.rotation.z,0,label+': office garden door closes when moving away');
 }
});

test('Stodoła /191 cabinets open on click and electric-lights toggle exists in Widoki i sterowanie',async()=>{
 const html=await read('../trzy-domy-3d/standalone.html');
 assert.ok(html.includes('id="electric-lights-toggle"'),'electric-lights-toggle button must exist');
 assert.ok(html.includes('interior191.appliances?.toggleAt'),'standalone.html must forward taps to active /191 appliances');
 assert.ok(html.includes('updateInteriorLights(activeCamera,controls.target,electricLightsOn)'),'draw() must pass electricLightsOn to light budget');

 const s2Data=JSON.parse(await read('../trzy-domy-3d/stodola2-191-data.json'));
 const s1=addStodola191Interior({THREE,scene:new THREE.Scene(),house:stodola191,data:stodola191InteriorData,parcel:'191',facadeColor:'#c8b28d',includeOutdoorEquipment:false,includeSiteEquipment:false});
 const s2=addStodola2191Interior({THREE,scene:new THREE.Scene(),house:buildHouse191Stodola2(stodola191),data:s2Data,parcel:'191',facadeColor:'#c8b28d',includeOutdoorEquipment:false,includeSiteEquipment:false});
 for(const [label,built] of [['Stodoła',s1],['Stodoła2',s2]]){
  built.group.updateMatrixWorld(true);
  assert.equal(typeof built.appliances?.toggleAt,'function',label+': appliances.toggleAt must exist');
  assert.equal(typeof built.appliances?.update,'function',label+': appliances.update must exist');
  const door=built.group.getObjectByName('office-under-stair-1-door-0');
  assert.ok(door,label+': office-under-stair-1-door-0 must exist');
  const pivot=door.parent.parent;
  const center=new THREE.Box3().setFromObject(door).getCenter(new THREE.Vector3());
  const cam=new THREE.PerspectiveCamera(60,1,0.1,50);
  const camPos=new THREE.Vector3(...built.localToWorld([12.0,9.8,1.2]));
  cam.position.copy(camPos);
  cam.lookAt(center);
  cam.updateMatrixWorld(true);
  const ndc=center.clone().project(cam);
  const toggled=built.appliances.toggleAt({x:ndc.x,y:ndc.y},cam);
  assert.equal(toggled,true,label+': clicking office under-stair door must toggle it');
  built.appliances.update(performance.now()+400);
  assert.notEqual(pivot.rotation.z,0,label+': door hinge must rotate after toggle + update');
 }
});

test('Stodoła2 bay transom has no hole, stair railings are complete, and exterior walkway/wicket/sidewalk exist',async()=>{
 const s2Js=await read('../trzy-domy-3d/stodola2-191.js');
 const s2Data=JSON.parse(await read('../trzy-domy-3d/stodola2-191-data.json'));
 assert.equal(await read('../src/model/stodola-191.js'),await read('../trzy-domy-3d/stodola-191.js'),'stodola-191.js mirror parity');
 assert.equal(await read('../src/model/stodola2-191.js'),s2Js,'stodola2-191.js mirror parity');
 assert.equal(s2Js.includes('7.76'),false,'Stodoła2 must not retain 7.76 bay transom/opening width');

 const s1=addStodola191Interior({THREE,scene:new THREE.Scene(),house:stodola191,data:stodola191InteriorData,parcel:'191',facadeColor:'#c8b28d',includeOutdoorEquipment:false,includeSiteEquipment:false});
 const s2=addStodola2191Interior({THREE,scene:new THREE.Scene(),house:buildHouse191Stodola2(stodola191),data:s2Data,parcel:'191',facadeColor:'#c8b28d',includeOutdoorEquipment:false,includeSiteEquipment:false});

 s2.group.updateMatrixWorld(true);
 const inv2=s2.group.matrix.clone().invert();
 const transom=s2.group.getObjectByName('garden-window-transom');
 assert.ok(transom,'Stodoła2 garden-window-transom must exist');
 transom.geometry.computeBoundingBox();
 const tbb=transom.geometry.boundingBox.clone().applyMatrix4(transom.matrixWorld.clone().premultiply(inv2));
 assert.ok(Math.abs(tbb.min.x-0.74)<=0.01&&Math.abs(tbb.max.x-8.46)<=0.01,
  `garden-window-transom must span [0.74, 8.46] without hole (got [${tbb.min.x.toFixed(2)}, ${tbb.max.x.toFixed(2)}])`);

 for(const [label,built,data] of [['Stodoła',s1,stodola191InteriorData],['Stodoła2',s2,s2Data]]){
  built.group.updateMatrixWorld(true);
  const inv=built.group.matrix.clone().invert();
  const sy=data.stairs.box[1];
  const localBox=name=>{
   const o=built.group.getObjectByName(name);
   assert.ok(o,label+': '+name+' must exist');
   o.geometry.computeBoundingBox();
   return o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld.clone().premultiply(inv));
  };
  const firstPost=localBox('stair-lower-left-post-0');
  assert.ok(Math.abs((firstPost.min.y+firstPost.max.y)/2-sy)<=0.02,label+': lower stair railing must start at step 0 (sy='+sy+')');
  const upperTop=localBox('stair-upper-left-top');
  const hallFront=localBox('upper-stair-hall-front-top');
  assert.ok(Math.abs(upperTop.max.z-hallFront.max.z)<=0.02,label+': upper stair guard top ('+upperTop.max.z.toFixed(2)+') must meet gallery rail ('+hallFront.max.z.toFixed(2)+')');
  const innerTop=localBox('stair-lower-inner-top');
  assert.ok(innerTop.max.x<data.stairs.box[0]+data.stairs.width,label+': stair-lower-inner-top must sit inside flight off office wall');
  const landingRail=localBox('landing-lower-top');
  const innerReturn=localBox('stair-lower-inner-return');
  const landingSideWall=localBox('stair-landing-wall-handrail-side');
  const landingBackWall=localBox('stair-landing-wall-handrail-back');
  const upperWall=localBox('stair-upper-wall-handrail');
  for(const [rName,rBox] of [['stair-lower-inner-top',innerTop],['stair-lower-inner-return',innerReturn],['stair-landing-wall-handrail-side',landingSideWall],['stair-landing-wall-handrail-back',landingBackWall]]){
   assert.ok(Math.abs(rBox.max.z-landingRail.max.z)<=0.025,label+': '+rName+' ('+rBox.max.z.toFixed(2)+') must match landing guard height ('+landingRail.max.z.toFixed(2)+')');
  }
  assert.ok(Math.abs(upperWall.max.z-upperTop.max.z)<=0.025,label+': stair-upper-wall-handrail ('+upperWall.max.z.toFixed(2)+') must match upper guard height ('+upperTop.max.z.toFixed(2)+')');
 }

 const html=await read('../trzy-domy-3d/standalone.html');
 for(const marker of ['stodola-entry-wicket','stodola-entry-post','stodola-entry-walkway','stodola2-entry-walkway','street-191-sidewalk','street-191-sidewalk-paving']){
  assert.ok(html.includes(marker),'standalone.html must define '+marker);
 }
});

test('Stodoła /191 living room updates (recliner, herringbone floor, green rug, no olive collision, larger TV/shelf/soundbar, clickable fireplace, beige sofa)',async()=>{
 const s2Data=JSON.parse(await read('../trzy-domy-3d/stodola2-191-data.json'));
 const s1=addStodola191Interior({THREE,scene:new THREE.Scene(),house:stodola191,data:stodola191InteriorData,parcel:'191',facadeColor:'#c8b28d',includeOutdoorEquipment:false,includeSiteEquipment:false});
 const s2=addStodola2191Interior({THREE,scene:new THREE.Scene(),house:buildHouse191Stodola2(stodola191),data:s2Data,parcel:'191',facadeColor:'#c8b28d',includeOutdoorEquipment:false,includeSiteEquipment:false});
 const {stodolaFurniturePlacements,stodola2FurniturePlacements,stodolaRecliner,stodola2Armchair,stodola2SideTable,stodola2CoffeeObstacle,stodola2DiningObstacle,stodola2OliveLiving,stodola2OliveDining,stodola2ArcLamp}=runInNewContext(
  section('const stodolaFurniturePlacements=','// Stylizacja wnętrza Stodoły')+'\n({stodolaFurniturePlacements,stodola2FurniturePlacements,stodolaRecliner,stodola2Armchair,stodola2SideTable,stodola2CoffeeObstacle,stodola2DiningObstacle,stodola2OliveLiving,stodola2OliveDining,stodola2ArcLamp})',
  {}
 );
 const obbCorners=(cx,cy,[sx,sy],yaw)=>{
  const c=Math.cos(yaw),s=Math.sin(yaw);
  return [[-sx/2,-sy/2],[sx/2,-sy/2],[sx/2,sy/2],[-sx/2,sy/2]].map(([lx,ly])=>[cx+lx*c-ly*s,cy+lx*s+ly*c]);
 };
 const satOverlap=(A,B)=>{
  for(const poly of [A,B])for(let i=0;i<4;i++){
   const p0=poly[i],p1=poly[(i+1)%4],nx=-(p1[1]-p0[1]),ny=p1[0]-p0[0];
   const pA=A.map(p=>p[0]*nx+p[1]*ny),pB=B.map(p=>p[0]*nx+p[1]*ny);
   if(Math.max(...pA)<Math.min(...pB)||Math.max(...pB)<Math.min(...pA))return false;
  }
  return true;
 };
 {
  const list=stodolaFurniturePlacements,rec=stodolaRecliner,data=stodola191InteriorData;
  assert.equal(list.some(item=>item.id==='living-armchair'),false,'Stodoła: old armchair GLB removed');
  assert.equal(list.some(item=>item.id==='living-oak-shelves'),false,'Stodoła: side shelves next to TV removed');
  assert.equal(list.some(item=>item.id==='stump-side-table'),false,'Stodoła: stump behind recliner removed');
  assert.equal(list.some(item=>item.id==='brass-arc-lamp'),false,'Stodoła: center floor lamp removed');
  const sofa=list.find(item=>item.id==='sofa'),ctab=list.find(item=>item.id==='coffee-table');
  const stools=[0,1,2].map(i=>list.find(item=>item.id==='bar-stool-'+i));
  const island=data.furniture.find(item=>item.id==='kitchen-island');
  const islandMid=(island.box[0]+island.box[2])/2;
  assert.ok(Math.abs(stools[1].position[0]-islandMid)<=0.02,'Stodoła: middle bar stool centered on island');
  assert.ok(Math.abs((stools[1].position[0]-stools[0].position[0])-(stools[2].position[0]-stools[1].position[0]))<=0.02,'Stodoła: bar stools evenly spaced');
  assert.ok(sofa&&sofa.materialColors&&sofa.materialColors.CreamLinen==='#9e8a72','Stodoła: sofa uses darker warm beige materialColors');
  assert.ok(sofa.position[0]>=3.55&&ctab.position[0]>=2.40,'Stodoła: sofa and coffee table moved further from TV');
  assert.ok(rec.position[0]>=2.45&&rec.position[1]<12.60,'Stodoła: recliner moved back and further from TV cleanly');
  const recBox=obbCorners(rec.position[0],rec.position[1],rec.walkSize,rec.yaw);
  assert.equal(satOverlap(recBox,obbCorners(stools[0].position[0],stools[0].position[1],stools[0].walkSize,0)),false,'Stodoła: recliner clears bar-stool-0');
  assert.equal(satOverlap(recBox,obbCorners(sofa.position[0],sofa.position[1],sofa.walkSize,0)),false,'Stodoła: recliner clears sofa');
  assert.equal(satOverlap(recBox,obbCorners(ctab.position[0],ctab.position[1],ctab.size,0)),false,'Stodoła: recliner clears coffee-table');
 }
 {
  const list=stodola2FurniturePlacements,data=s2Data;
  const sofa=list.find(item=>item.id==='sofa');
  const stools=[0,1,2].map(i=>list.find(item=>item.id==='bar-stool-'+i));
  const island=data.furniture.find(item=>item.id==='kitchen-island');
  const islandMid=(island.box[0]+island.box[2])/2;
  assert.ok(Math.abs(stools[1].position[0]-islandMid)<=0.02,'Stodoła2: middle bar stool centered on island');
  assert.ok(Math.abs((stools[1].position[0]-stools[0].position[0])-(stools[2].position[0]-stools[1].position[0]))<=0.02,'Stodoła2: bar stools evenly spaced');
  assert.equal(sofa?.materialColors?.CreamLinen,'#ece5d9','Stodoła2: sofa uses cream linen (#ece5d9)');
  assert.equal(sofa?.materialColors?.SandPillow,'#637887','Stodoła2: sofa uses slate-blue pillows (#637887)');
  const sofaBox=obbCorners(sofa.position[0],sofa.position[1],sofa.walkSize,0);
  const stool0Box=obbCorners(stools[0].position[0],stools[0].position[1],stools[0].walkSize,0);
  const armBox=obbCorners(stodola2Armchair.position[0],stodola2Armchair.position[1],stodola2Armchair.walkSize,stodola2Armchair.yaw);
  const sideBox=obbCorners(stodola2SideTable.position[0],stodola2SideTable.position[1],stodola2SideTable.size,0);
  const coffeeBox=obbCorners(stodola2CoffeeObstacle.position[0],stodola2CoffeeObstacle.position[1],stodola2CoffeeObstacle.size,0);
  const spawnBox=obbCorners(5.15,12.15,[0.30,0.30],0);
  for(const [name,box] of [['armchair',armBox],['sideTable',sideBox],['coffeeTables',coffeeBox]]){
   assert.equal(satOverlap(box,sofaBox),false,'Stodoła2: '+name+' clears sofa');
   assert.equal(satOverlap(box,stool0Box),false,'Stodoła2: '+name+' clears bar-stool-0');
   assert.equal(satOverlap(box,spawnBox),false,'Stodoła2: '+name+' clears startup walk spawn [5.15, 12.15]');
  }
  assert.equal(satOverlap(armBox,sideBox),false,'Stodoła2: armchair clears travertine side table');
  assert.equal(satOverlap(armBox,coffeeBox),false,'Stodoła2: armchair clears coffee tables');
  assert.equal(satOverlap(obbCorners(stodola2DiningObstacle.position[0],stodola2DiningObstacle.position[1],stodola2DiningObstacle.size,0),spawnBox),false,'Stodoła2: dining table clears startup spawn');
  assert.ok(stodola2OliveLiving&&stodola2OliveDining&&stodola2ArcLamp,'Stodoła2: olive trees and arc lamp obstacles defined');
 }
 const styleSource=section('const stodolaFurniturePlacements=','function setupRobotVacuum(');
 runInNewContext(styleSource+'\nstyleFirstStodola();',{THREE,interior191Stodola:s1,interior191Stodola2:s2,stodola191InteriorData,stodola2191InteriorData:s2Data});
 for(const [label,built] of [['Stodoła',s1],['Stodoła2',s2]]){
  if(label==='Stodoła'){
   assert.ok(built.group.getObjectByName('living-recliner')?.visible,label+': custom light-brown recliner exists');
  }else{
   assert.equal(built.group.getObjectByName('living-recliner'),undefined,label+': old recliner omitted in Stodoła 2 visualization');
   for(const vName of [
    'kitchen-travertine-floor','kitchen-viz-island','kitchen-viz-island-top','kitchen-viz-vitrine',
    'kitchen-viz-farmhouse-sink','kitchen-viz-upper-ext','kitchen-viz-under-led','kitchen-viz-wood-soffit',
    'vestibule-viz-muntins','kitchen-viz-dome-0','kitchen-viz-dome-1','dining-viz-dome-0','dining-viz-dome-1',
    'dining-viz-table','living-slate-armchair','living-travertine-sidetable','living-viz-coffee-tables',
    'living-viz-arc-lamp','olive-viz-living','olive-viz-dining','curtain-viz-garden-left','curtain-viz-terrace-left',
    'mezzanine-viz-painting','mezzanine-viz-armchair','mezzanine-viz-lamp-table','stair-viz-rods','stair-viz-vase'
   ]){
    assert.ok(built.group.getObjectByName(vName)?.visible,label+': visualization object '+vName+' must exist and be visible');
   }
   assert.equal(built.group.getObjectByName('fireplace-zellige-breast')?.material?.color?.getHexString(),'e2d8ca',label+': fireplace uses warm beige travertine plaster (#e2d8ca)');
   assert.equal(built.group.getObjectByName('vestibule-screen-left-jamb')?.material?.color?.getHexString(),'637887',label+': vestibule screen frame uses slate-blue (#637887)');
   assert.equal(built.group.getObjectByName('stair-lower-left-perforated-infill')?.visible,false,label+': perforated stair infill hidden');
   assert.ok(built.group.getObjectByName('living-globe-rod-10')?.visible,label+': 11 living room bubble globes exist');

   // Interactive island drawers (12) + curved outward-opening end doors (4)
   assert.ok(built.islandStorage,label+': islandStorage controller exists');
   const stItems=built.islandStorage.list();
   assert.equal(stItems.length,16,label+': island has 12 drawers + 4 curved end doors');
   for(let col=0;col<4;col++)for(let row=0;row<3;row++){
    const drw=built.group.getObjectByName('kitchen-viz-island-drawer-'+col+'-'+row);
    assert.ok(drw&&drw.visible,label+': island drawer '+col+'-'+row+' exists');
    let dynOk=true;
    drw.traverse(n=>{if(!n.userData?.dynamic)dynOk=false;});
    assert.equal(dynOk,true,label+': island drawer '+col+'-'+row+' marked dynamic');
   }
   built.group.updateMatrixWorld(true);
   const testDrawer=built.group.getObjectByName('kitchen-viz-island-drawer-1-1');
   const drwFront=built.group.getObjectByName('kitchen-viz-island-drawer-1-1-front');
   const drwCenter=new THREE.Box3().setFromObject(drwFront).getCenter(new THREE.Vector3());
   const dCam=new THREE.PerspectiveCamera(60,1,0.1,50);
   dCam.position.set(...built.localToWorld([3.84,9.75,1.40]));
   dCam.lookAt(drwCenter);
   dCam.updateMatrixWorld(true);
   const drwNdc=drwCenter.clone().project(dCam);
   assert.equal(built.appliances.toggleAt({x:drwNdc.x,y:drwNdc.y},dCam),true,label+': clicking island drawer toggles it');
   built.appliances.update(1000);
   built.appliances.update(1450);
   assert.ok(testDrawer.position.y<10.0,label+': open island drawer slides outward along -Y ('+testDrawer.position.y.toFixed(2)+')');
   assert.equal(built.appliances.toggleAt({x:drwCenter.clone().project(dCam).x,y:drwCenter.clone().project(dCam).y},dCam),true,label+': clicking open drawer toggles it shut');
   built.islandStorage.toggle('kitchen-viz-island-drawer-1-1');
   built.islandStorage.toggle('kitchen-viz-island-drawer-1-1');
   built.appliances.update(2000);built.appliances.update(2450);
   assert.ok(Math.abs(testDrawer.position.y-10.35)<0.005,label+': closed drawer returns to y=10.35');

   const islandCtr=new THREE.Vector2(4.19,10.86);
   for(const [eName,expectedSign,tipX,tipY] of [
    ['kitchen-viz-island-end-left-kitchen',1,-0.51,0.51],
    ['kitchen-viz-island-end-left-salon',-1,-0.51,-0.51],
    ['kitchen-viz-island-end-right-kitchen',-1,0.51,0.51],
    ['kitchen-viz-island-end-right-salon',1,0.51,-0.51]
   ]){
    const doorGrp=built.group.getObjectByName(eName);
    assert.ok(doorGrp&&doorGrp.visible,label+': '+eName+' exists');
    assert.equal(doorGrp.userData.dynamic,true,label+': '+eName+' marked dynamic');
    const closedTip=new THREE.Vector2(doorGrp.position.x+tipX,doorGrp.position.y+tipY);
    const closedDist=closedTip.distanceTo(islandCtr);
    assert.equal(built.islandStorage.toggle(eName),true,label+': '+eName+' opens on toggle');
    built.appliances.update(3000);built.appliances.update(3450);
    assert.ok(Math.sign(doorGrp.rotation.z)===expectedSign&&Math.abs(Math.abs(doorGrp.rotation.z)-1.75)<0.01,
     label+': '+eName+' swings outward with angle '+doorGrp.rotation.z.toFixed(2));
    const c=Math.cos(doorGrp.rotation.z),s=Math.sin(doorGrp.rotation.z);
    const openTip=new THREE.Vector2(doorGrp.position.x+tipX*c-tipY*s,doorGrp.position.y+tipX*s+tipY*c);
    assert.ok(openTip.distanceTo(islandCtr)>closedDist+0.15,label+': '+eName+' free edge swings strictly outward away from island');
    assert.equal(built.islandStorage.toggle(eName),false,label+': '+eName+' closes on second toggle');
    built.appliances.update(4000);built.appliances.update(4450);
   }

   // Verify office under-stair door still toggles through wrapped built.appliances
   const offDoor=built.group.getObjectByName('office-under-stair-1-door-0');
   const offPivot=offDoor.parent.parent;
   built.group.updateMatrixWorld(true);
   const offCenter=new THREE.Box3().setFromObject(offDoor).getCenter(new THREE.Vector3());
   const offCam=new THREE.PerspectiveCamera(60,1,0.1,50);
   offCam.position.set(...built.localToWorld([12.0,9.8,1.2]));
   offCam.lookAt(offCenter);offCam.updateMatrixWorld(true);
   const offNdc=offCenter.clone().project(offCam);
   assert.equal(built.appliances.toggleAt({x:offNdc.x,y:offNdc.y},offCam),true,label+': office-under-stair-1-door-0 still toggles via wrapped appliances');
   built.appliances.update(performance.now()+400);
   assert.notEqual(offPivot.rotation.z,0,label+': office-under-stair door rotates after toggle + update');
  }
  assert.ok(built.group.getObjectByName('mezzanine-stair-side-cap-rail')?.visible,label+': mezzanine stair side oak cap rail exists');
  assert.ok(built.group.getObjectByName('mezzanine-stair-front-cap-rail')?.visible,label+': mezzanine stair front oak cap rail exists');
  // 3 oak-framed couple photos above the stairs on u-suite-hall
  const sData=(label==='Stodoła2'?s2Data:stodola191InteriorData);
  const suiteWall=sData.walls.find(w=>w.id==='u-suite-hall');
  const wallFaceX=suiteWall.a[0]-suiteWall.thickness/2;
  const roofs=built.group.children.filter(c=>c.isMesh&&c.name.startsWith('interior-roof-lining-'));
  built.group.updateMatrixWorld(true);
  const invM=built.group.matrixWorld.clone().invert();
  for(let pIdx=0;pIdx<3;pIdx++){
   const pic=built.group.getObjectByName('stair-photo-image-'+pIdx);
   const backObj=built.group.getObjectByName('stair-photo-back-'+pIdx);
   const topBar=built.group.getObjectByName('stair-photo-frame-'+pIdx+'-top');
   const botBar=built.group.getObjectByName('stair-photo-frame-'+pIdx+'-bottom');
   assert.equal(built.group.getObjectByName('stair-photo-mat-'+pIdx),undefined,label+': white passe-partout mat removed on photo '+pIdx);
   assert.ok(pic?.visible&&backObj?.visible&&topBar?.visible&&botBar?.visible,label+': stair photo '+pIdx+' & oak frame exist and are visible');
   topBar.geometry.computeBoundingBox();
   const topBb=topBar.geometry.boundingBox.clone().applyMatrix4(topBar.matrixWorld.clone().premultiply(invM));
   botBar.geometry.computeBoundingBox();
   const botBb=botBar.geometry.boundingBox.clone().applyMatrix4(botBar.matrixWorld.clone().premultiply(invM));
   assert.ok(Math.abs(topBb.max.x-wallFaceX)<=0.02,label+': stair frame '+pIdx+' sits flush against u-suite-hall wall');
   assert.ok(botBb.min.z>3.20,label+': stair frame '+pIdx+' clears upper slab floor');
   const handrailZ=y=>y<=9.20?4.26:y>=11.34?2.64:4.26-(y-9.20)*(4.26-2.64)/(11.34-9.20);
   assert.ok(botBb.min.z>handrailZ(botBb.min.y)+0.20,label+': stair frame '+pIdx+' sits cleanly above stair handrail');
   const rHits=new THREE.Raycaster(new THREE.Vector3(wallFaceX-0.06,pic.position.y,2.0).applyMatrix4(built.group.matrixWorld),new THREE.Vector3(0,0,1).transformDirection(built.group.matrixWorld)).intersectObjects(roofs,false);
   assert.ok(rHits.length>0,label+': roof lining detected above stair photo '+pIdx);
   const roofZ=rHits[0].point.clone().applyMatrix4(invM).z;
   assert.ok(topBb.max.z<roofZ-0.15,label+': stair frame '+pIdx+' top ('+topBb.max.z.toFixed(2)+') clears sloped roof ('+roofZ.toFixed(2)+')');
   const pUv=pic.geometry.getAttribute('uv'),pPos=pic.geometry.getAttribute('position');
   for(let k=0;k<pUv.count;k++){
    if(pUv.getX(k)===0&&pUv.getY(k)===1)assert.ok(pPos.getY(k)<-0.15&&pPos.getZ(k)>0.2,label+': stair photo '+pIdx+' top-left UV maps to -y/+z (upright & unmirrored)');
    if(pUv.getX(k)===1&&pUv.getY(k)===1)assert.ok(pPos.getY(k)>0.15&&pPos.getZ(k)>0.2,label+': stair photo '+pIdx+' top-right UV maps to +y/+z (upright & unmirrored)');
   }
  }
  // Backlit 3D wooden world map (LosokaWood Wzór II 148×79 cm, unsquished, PL) on u-suite-front opposite master-bed
  const mapBase=built.group.getObjectByName('bedroom-world-map-base');
  const mapTop=built.group.getObjectByName('bedroom-world-map-top');
  const mapGlow=built.group.getObjectByName('bedroom-world-map-glow');
  const mapLight=built.group.getObjectByName('bedroom-world-map-light');
  assert.ok(mapBase?.visible&&mapTop?.visible&&mapGlow?.visible&&mapLight?.visible,label+': backlit 3D world map layers & LED exist and start lit');
  assert.ok(built.worldMap&&built.worldMap.isLit()===true,label+': worldMap controller starts lit');
  const frontW=sData.walls.find(w=>w.id==='u-suite-front');
  const wallFaceY=frontW.a[1]+frontW.thickness/2;
  const door0End=frontW.a[0]+frontW.doors[0][1],door1Start=frontW.a[0]+frontW.doors[1][0];
  mapBase.geometry.computeBoundingBox();
  const mapBb=mapBase.geometry.boundingBox.clone().applyMatrix4(mapBase.matrixWorld.clone().premultiply(invM));
  const mapActualW=mapBb.max.x-mapBb.min.x,mapActualH=mapBb.max.z-mapBb.min.z;
  assert.ok(mapActualW>=1.45&&mapActualH>=0.77,label+': world map is enlarged ('+mapActualW.toFixed(2)+'x'+mapActualH.toFixed(2)+'m)');
  assert.ok(Math.abs(mapActualW/mapActualH-1600/850)<0.03,label+': world map plane matches 1600x850 unsquished aspect ratio');
  assert.ok(mapBb.min.x>door0End+0.05&&mapBb.max.x<door1Start-0.05,label+': world map sits cleanly on solid pier between bedroom doors');
  assert.ok(Math.abs((mapBb.min.y+mapBb.max.y)/2-wallFaceY)<=0.025,label+': world map mounts flush on u-suite-front');
  assert.ok(mapBb.min.z>4.45&&mapBb.max.z<5.45,label+': world map hangs higher at balanced eye level in bedroom');
  const mUv=mapBase.geometry.getAttribute('uv'),mPos=mapBase.geometry.getAttribute('position');
  for(let k=0;k<mUv.count;k++){
   if(mUv.getX(k)===0&&mUv.getY(k)===1)assert.ok(mPos.getX(k)<-0.5&&mPos.getZ(k)>0.3,label+': map top-left UV maps to -x/+z (Americas left, upright)');
   if(mUv.getX(k)===1&&mUv.getY(k)===1)assert.ok(mPos.getX(k)>0.5&&mPos.getZ(k)>0.3,label+': map top-right UV maps to +x/+z (Asia right, upright)');
  }
  assert.equal(built.worldMap.toggle(),false,label+': clicking world map turns backlight OFF');
  assert.equal(mapGlow.visible,false);
  assert.equal(mapLight.visible,false);
  assert.equal(built.worldMap.toggle(),true,label+': clicking world map again turns backlight ON');
  assert.equal(mapGlow.visible,true);
  assert.equal(mapLight.visible,true);
  const fridgeBack=built.group.getObjectByName('kitchen-tall-fridge-back');
  assert.equal(fridgeBack?.material?.color?.getHexString(),'f1f2ef',label+': fridge interior remains Snow White (#f1f2ef)');
  const fridgeDoor=built.group.getObjectByName('kitchen-tall-fridge');
  assert.equal(fridgeDoor?.material?.name,'Natural grained oak veneer',label+': fridge outer door uses natural oak wood finish');
  assert.ok(built.group.getObjectByName('living-herringbone-floor')?.visible,label+': herringbone oak floor exists');
  assert.equal(built.group.getObjectByName('olive-planter')?.visible,false,label+': olive planter near window hidden');
  assert.equal(built.navigation.obstacles.some(o=>o.id.startsWith('olive-pot-')),false,label+': olive pot obstacle removed');
  const tvScreen=built.group.getObjectByName('living-tv-screen');
  assert.ok(tvScreen&&tvScreen.geometry?.parameters?.height>=1.85,label+': larger TV screen (>=1.85 m) exists');
  const topShelf=built.group.getObjectByName('living-tv-top-shelf');
  assert.ok(topShelf&&topShelf.position.z>2.1,label+': single floating shelf above TV exists');
  const soundbar=built.group.getObjectByName('living-soundbar');
  assert.ok(soundbar&&soundbar.position.z>0.52&&soundbar.position.z<0.62,label+': soundbar sits cleanly on RTV console');
  let rugColor=null;
  built.group.traverse(o=>{
   if(o.isMesh&&o.userData?.furnitureId==='living-rug'&&o.material?.color)rugColor=o.material.color.getHexString();
  });
  assert.equal(rugColor,label==='Stodoła'?'4e6f52':'e2dacd',label+': living room rug must match variant styling');
  assert.ok(built.fireplace,label+': interactive fireplace controller must exist');
  assert.equal(built.fireplace.isLit(),false,label+': fireplace starts unlit');
  const flames=built.group.getObjectByName('fireplace-flames');
  const fpLight=built.group.getObjectByName('fireplace-point-light');
  assert.equal(flames?.visible,false);
  assert.equal(fpLight?.visible,false);
  built.fireplace.toggle();
  assert.equal(built.fireplace.isLit(),true,label+': fireplace ignites on toggle');
  assert.equal(flames?.visible,true);
  assert.equal(fpLight?.visible,true);
  assert.equal(built.fireplace.update(1000),true,label+': lit fireplace animates');
  built.fireplace.toggle();
  assert.equal(built.fireplace.isLit(),false,label+': fireplace extinguishes on second toggle');
  assert.equal(flames?.visible,false);
  // Clickable interactive TV (Kapitan Bomba -> Życie na kredycie -> bouncing DVD -> off)
  assert.ok(built.tv,label+': interactive TV controller must exist');
  const tvDisp=built.group.getObjectByName('living-tv-display');
  const tvLight=built.group.getObjectByName('living-tv-light');
  assert.ok(tvDisp&&tvLight,label+': TV display and point light exist');
  const uvAttr=tvDisp.geometry.getAttribute('uv');
  const posAttr=tvDisp.geometry.getAttribute('position');
  for(let k=0;k<uvAttr.count;k++){
   if(uvAttr.getX(k)===0&&uvAttr.getY(k)===1){
    assert.ok(posAttr.getY(k)>0.9&&posAttr.getZ(k)>0.5,label+': top-left UV must map to +y/+z (upright & unmirrored)');
   }
   if(uvAttr.getX(k)===1&&uvAttr.getY(k)===1){
    assert.ok(posAttr.getY(k)<-0.9&&posAttr.getZ(k)>0.5,label+': top-right UV must map to -y/+z (upright & unmirrored)');
   }
  }
  assert.equal(built.tv.getChannel(),'off');
  assert.equal(tvDisp.visible,false);
  assert.equal(tvLight.visible,false);
  assert.equal(built.tv.toggle(),'the-office',label+': 1st click plays The Office (US)');
  assert.equal(tvDisp.visible,true);
  assert.equal(tvLight.visible,true);
  assert.equal(built.tv.update(1000),true);
  assert.equal(built.tv.toggle(),'kapitan-bomba',label+': 2nd click plays Kapitan Bomba');
  assert.equal(built.tv.update(1050),true);
  assert.equal(built.tv.toggle(),'zycie-na-kredycie',label+': 3rd click plays Życie na kredycie (Krystian)');
  assert.equal(built.tv.update(1100),true);
  assert.equal(built.tv.toggle(),'dvd',label+': 4th click plays bouncing DVD');
  const startColorIdx=built.tv.getDvdBounds().colorIdx;
  for(let ms=1150;ms<=6000;ms+=50)assert.equal(built.tv.update(ms),true);
  const endB=built.tv.getDvdBounds();
  assert.ok(endB.x>=8&&endB.x+endB.w<=632&&endB.y>=8&&endB.y+endB.h<=352,label+': DVD stays within screen bounds');
  assert.notEqual(endB.colorIdx,startColorIdx,label+': DVD changes color when bouncing off edges');
  assert.equal(built.tv.toggle(),'off',label+': 5th click turns TV off');
  assert.equal(tvDisp.visible,false);
  assert.equal(tvLight.visible,false);
  assert.equal(built.tv.update(6100),false);
  built.tv.toggle();
  assert.equal(built.tv.stop(),'off',label+': stop() resets TV to off');
  // Clickable interactive Soundbar (Spotify TV: Bitamina Dom -> Sweet Home Alabama -> Country Roads -> off)
  assert.ok(built.soundbar,label+': interactive soundbar controller must exist');
  const sbLed=built.group.getObjectByName('living-soundbar-led');
  assert.ok(sbLed,label+': soundbar LED mesh exists');
  assert.equal(built.soundbar.getTrack(),'off');
  assert.equal(sbLed.material.emissive.getHexString(),'9ec8ff',label+': idle soundbar LED is soft blue');
  assert.equal(built.soundbar.toggle(),'spotify-dom',label+': 1st soundbar click plays Bitamina Dom');
  assert.equal(tvDisp.visible,true);
  assert.equal(tvLight.visible,true);
  assert.equal(sbLed.material.emissive.getHexString(),'1db954',label+': playing soundbar LED glows Spotify green');
  assert.equal(built.tv.update(6200),true,label+': Spotify TV animates on draw loop');
  assert.equal(built.soundbar.toggle(),'spotify-alabama',label+': 2nd soundbar click plays Sweet Home Alabama');
  assert.equal(built.soundbar.toggle(),'spotify-country-roads',label+': 3rd soundbar click plays Country Roads');
  // Mutual exclusion between TV and Soundbar
  assert.equal(built.tv.toggle(),'the-office',label+': clicking TV switches back to TV channel 1');
  assert.equal(built.soundbar.getTrack(),'off',label+': starting TV stops Spotify track');
  assert.equal(sbLed.material.emissive.getHexString(),'9ec8ff',label+': LED resets when TV takes over');
  assert.equal(built.soundbar.toggle(),'spotify-dom',label+': clicking soundbar resumes Spotify from track 1');
  assert.equal(built.tv.getChannel(),'off',label+': starting soundbar stops TV channel');
  assert.equal(built.soundbar.toggle(),'spotify-alabama');
  assert.equal(built.soundbar.toggle(),'spotify-country-roads');
  assert.equal(built.soundbar.toggle(),'off',label+': 4th soundbar click turns Spotify off');
  assert.equal(tvDisp.visible,false);
  assert.equal(tvLight.visible,false);
  assert.equal(sbLed.material.emissive.getHexString(),'9ec8ff');
  assert.equal(built.tv.update(6300),false);
  built.soundbar.toggle();
  assert.equal(built.tv.stop(),'off',label+': tv.stop() clears soundbar playback as well');
  assert.equal(built.soundbar.getTrack(),'off');
 }
 for(const mediaFile of [
  '0595623d72f9.mp4','04f833c82a12.mp4',
  '38b76ad4d64e.mp4',
  'c2ed565a5d62.mp4','75eca06202c9.mp4',
  '08848dc3a0f5.mp4',
  'a67ee1e974c8.mp3','a67ee1e974c8.jpg','2a22deb71317.mp3','2a22deb71317.jpg','e961b538ba76.mp3','e961b538ba76.jpg',
  'stair-photo-1.jpg','stair-photo-2.jpg','stair-photo-3.jpg',
  'bedroom-world-map.png','bedroom-world-map-top.png','bedroom-world-map-glow.png'
 ]){
  const st=statSync(new URL('../trzy-domy-3d/media/'+mediaFile,import.meta.url));
  const minBytes=mediaFile.endsWith('.mp4')?102400:mediaFile.startsWith('bedroom-world-map')?20480:mediaFile.endsWith('.mp3')||mediaFile.startsWith('stair-photo-')?10240:3072;
  assert.ok(st.size>minBytes,'Media asset must exist and be non-empty: '+mediaFile);
 }
 const html=await read('../trzy-domy-3d/standalone.html');
 assert.ok(html.includes('interior191?.tv?.update?.(now)'),'draw loop must update active TV/Spotify channel');
 assert.ok(html.includes('interior?.projector?.update?.(now)'),'draw loop must update /193 video projector');
 assert.ok(html.includes('interior191.tv?.toggleAt(ndc,activeCamera)'),'tap handler must toggle TV on click');
 assert.ok(html.includes('interior191.soundbar?.toggleAt(ndc,activeCamera)'),'tap handler must toggle Soundbar on click');
 assert.ok(html.includes('interior191.worldMap?.toggleAt(ndc,activeCamera)'),'tap handler must toggle bedroom world map LED');
 assert.ok(html.includes('./media/0595623d72f9.mp4'),'standalone.html must wire The Office US video');
 assert.ok(html.includes('./media/04f833c82a12.mp4'),'standalone.html must wire Kapitan Bomba video');
 assert.ok(html.includes('./media/38b76ad4d64e.mp4'),'standalone.html must wire Życie na kredycie video');
 assert.ok(html.includes('./media/c2ed565a5d62.mp4'),'standalone.html must wire /193 Ricardo video');
 assert.ok(html.includes('./media/75eca06202c9.mp4'),'standalone.html must wire /193 Hotel Paradise video');
 assert.ok(html.includes('./media/08848dc3a0f5.mp4'),'standalone.html must wire /193 Margareta video');
 assert.ok(html.includes('./media/a67ee1e974c8.mp3'),'standalone.html must wire Bitamina Dom MP3');
 assert.ok(html.includes('./media/2a22deb71317.mp3'),'standalone.html must wire Sweet Home Alabama MP3');
 assert.ok(html.includes('./media/e961b538ba76.mp3'),'standalone.html must wire Country Roads MP3');
});

test('Projector /193 starts OFF by default and cycles Życie na kredycie (Ricardo) -> Hotel Paradise -> Margareta',async()=>{
 const projScene=new THREE.Scene();
 const built193=addIconInterior({THREE,scene:projScene,house,data:interiorData});
 const setupProj=runInNewContext(section('function setupProjector193Media','setupProjector193Media(interior')+'\nsetupProjector193Media',{THREE,scene:projScene});
 setupProj(built193,interiorData);
 const lens=built193.group.getObjectByName('living-room-projector').getObjectByName('projector-lens-glass');
 assert.ok(built193.group.getObjectByName('projector-193-screen-hitbox'),'193 projection screen hitbox exists');
 assert.equal(built193.projector.isOn,false,'/193 projector must start OFF by default');
 assert.equal(built193.projector.getChannel(),'off');
 assert.equal(lens.material.emissive.getHex(),0,'/193 projector lens starts dark');
 assert.equal(built193.projector.toggle(),'zycie-ricardo','1st click projects Życie na kredycie (Ricardo)');
 assert.equal(built193.projector.isOn,true);
 assert.equal(lens.material.emissive.getHex(),0xa8d8ff);
 assert.equal(built193.projector.update(1000),true);
 assert.equal(built193.projector.toggle(),'hotel-paradise','2nd click projects Hotel Paradise');
 assert.equal(built193.projector.update(1050),true);
 assert.equal(built193.projector.toggle(),'kochaj-margareta','3rd click projects Kochaj albo wróć (Margareta)');
 assert.equal(built193.projector.update(1100),true);
 assert.equal(built193.projector.toggle(),'off','4th click turns /193 projector OFF');
 assert.equal(built193.projector.isOn,false);
 assert.equal(lens.material.emissive.getHex(),0);
 assert.equal(built193.projector.update(1150),false);
});

test('Clickable robot vacuum cleans /193 and /191 Stodoła & Stodoła 2 for 30s obstacle-free then returns to dock',async()=>{
 const s1Data=stodola191InteriorData;
 const s2Data=JSON.parse(await read('../trzy-domy-3d/stodola2-191-data.json'));
 const sc193=new THREE.Scene(),scS1=new THREE.Scene(),scS2=new THREE.Scene();
 const b193=addIconInterior({THREE,scene:sc193,house,data:interiorData});
 const bS1=addStodola191Interior({THREE,scene:scS1,house:stodola191,data:s1Data,parcel:'191',facadeColor:'#c8b28d',includeOutdoorEquipment:false,includeSiteEquipment:false});
 const bS2=addStodola2191Interior({THREE,scene:scS2,house:buildHouse191Stodola2(stodola191),data:s2Data,parcel:'191',facadeColor:'#c8b28d',includeOutdoorEquipment:false,includeSiteEquipment:false});
 const styleSource=section('const stodolaFurniturePlacements=','function setupRobotVacuum(');
 runInNewContext(styleSource+'\nstyleFirstStodola();',{THREE,interior191Stodola:bS1,interior191Stodola2:bS2,stodola191InteriorData:s1Data,stodola2191InteriorData:s2Data});
 const setupRobot=runInNewContext(section('function setupRobotVacuum','if(typeof interior!==\'undefined\')setupRobotVacuum')+'\nsetupRobotVacuum',{THREE});
 const {batchStaticInteriorDetails}=await load(await read('../src/model/static-detail-batches.js'));
 const setups=[
  ['193',b193,sc193,{leftX:1.78,leftEndY:12.08,rightX:6.72,midY:12.08,aisleX:4.92,aisleEndY:15.55,aisleY:9.76}],
  ['191-stodola',bS1,scS1,{leftX:1.38,leftEndY:11.80,rightX:6.72,midY:12.22,aisleX:4.68,aisleEndY:15.55,aisleY:9.76}],
  ['191-stodola2',bS2,scS2,{leftX:1.38,leftEndY:11.95,rightX:7.05,midY:12.15,aisleX:4.94,aisleEndY:15.25,aisleY:9.76}]
 ];
 for(const [label,built,sc,opts] of setups){
  const rv=setupRobot(built,opts);
  assert.ok(rv,label+': setupRobotVacuum attaches controller');
  batchStaticInteriorDetails(THREE,built.group);
  const mover=built.group.getObjectByName('kitchen-robot-vacuum-mover');
  assert.ok(mover&&mover.getObjectByName('kitchen-robot-robot-bumper'),label+': robot mover survives static detail batching');
  assert.equal(rv.getState(),'docked',label+': starts docked');
  const [hx,hy]=rv.getHome();
  const lowObs=built.navigation.obstacles.filter(o=>o.minZ<.25&&o.maxZ>.01&&!o.id.startsWith('robot-tower-')&&o.id!=='kitchen-robot-cabinet-door');
  const col=createWalkCollision(lowObs,.14);
  assert.equal(rv.toggle(),'exiting',label+': first click starts exiting dock');
  let now=100,seenClean=false,seenReturn=false,traveled=0,prevPos=rv.getPosition();
  for(let step=0;step<1400;step++){
   now+=50;
   const active=rv.update(now);
   const pos=rv.getPosition(),st=rv.getState();
   traveled+=Math.hypot(pos[0]-prevPos[0],pos[1]-prevPos[1]);
   prevPos=pos;
   if(st==='cleaning')seenClean=true;
   if(st==='returning')seenReturn=true;
   if(pos[1]>9.55){
    const worldPt=built.localToWorld([pos[0],pos[1],0]).slice(0,2);
    assert.equal(col.blocked(worldPt),false,label+': robot collides at local '+JSON.stringify(pos)+' state='+st);
   }
   if(!active)break;
  }
  assert.equal(seenClean,true,label+': entered cleaning patrol');
  assert.equal(seenReturn,true,label+': transitioned automatically to returning after 30s');
  assert.equal(rv.getState(),'docked',label+': returned cleanly to dock');
  assert.ok(rv.getCleanMs()>=30000,label+': cleaned for full 30s ('+rv.getCleanMs()+'ms)');
  assert.ok(traveled>15,label+': traveled across ground floor ('+traveled.toFixed(1)+'m)');
  const [ex,ey]=rv.getPosition();
  assert.ok(Math.hypot(ex-hx,ey-hy)<0.005,label+': parked back at exact dock coordinates');
  // Early click recall mid-clean
  rv.toggle();
  for(let k=0;k<60;k++){now+=50;rv.update(now);}
  assert.equal(rv.getState(),'cleaning');
  assert.equal(rv.toggle(),'returning',label+': second click recalls robot early');
  for(let k=0;k<600&&rv.getState()!=='docked';k++){now+=50;rv.update(now);}
  assert.equal(rv.getState(),'docked',label+': early recall returns to dock');
 }
 const html=await read('../trzy-domy-3d/standalone.html');
 assert.ok(html.includes('interior?.robotVacuum?.update?.(now)'),'draw loop updates /193 robot');
 assert.ok(html.includes('interior191?.robotVacuum?.update?.(now)'),'draw loop updates /191 robot');
 assert.ok(html.includes('interior.robotVacuum?.toggleAt(ndc, activeCamera)'),'tap handler toggles /193 robot');
 assert.ok(html.includes('interior191.robotVacuum?.toggleAt(ndc,activeCamera)'),'tap handler toggles /191 robot');
});

test('Shared-zone sauna rotated 90 deg toward /190 & West with aligned realistic botanical hedge',async()=>{
 const hedgeScene=new THREE.Scene();
 const shrubHelpers=
  section('function shrubSprigTexture','function sampleWoodyBed')+'\n'+
  section('function woodyRandom(seed)','function woodySprayTexture')+'\n'+
  section('function streetLeafTexture','function addStreetHedge')+'\n'+
  section('function gardenMulch(THREE)','function gardenPlantGeometry');
 const hedgeCode=section('const sharedHedge191Segs=[','\n{\n landscaping.objects')+'\n'+
  section('// Realistyczny dwuwarstwowy żywopłot','function updateStreetWicket');
 runInNewContext(shrubHelpers+'\n'+hedgeCode,{THREE,scene:hedgeScene,Math});
 const hedgeGroup=hedgeScene.getObjectByName('shared-zone-hedge-191');
 assert.ok(hedgeGroup,'shared-zone-hedge-191 group must be created');
 assert.ok(hedgeGroup.getObjectByName('shared-zone-hedge-core')?.isMesh,'hedge core mesh must exist');
 assert.ok(hedgeGroup.getObjectByName('shared-zone-hedge-mulch')?.isMesh,'hedge mulch strip must exist');
 const instancedShrubs=hedgeGroup.children.filter(c=>c.isInstancedMesh&&c.name.startsWith('shared-zone-hedge-shrubs-'));
 assert.ok(instancedShrubs.length>=2,'shared-zone hedge must use instanced shrubSpecimen meshes');
 assert.equal(hedgeCode.includes('IcosahedronGeometry'),false,'crude IcosahedronGeometry hedge removed');
 const html=await read('../trzy-domy-3d/standalone.html');
 assert.ok(html.includes("door.userData={kind:'door',widthM:.8,heightM:1.85,wall:'gable',side:'-x',faces:'shared'}"),
  'sauna door moved to -x gable facing shared zone');
 assert.ok(html.includes('saunaObj.center=[23.746,6.105];'),
  'sauna center shifted cleanly onto rotated /190-/191 boundary alignment');
});

test('Garden greenhouse with tomatoes, cucumbers and lettuce sits 5m behind sauna facing sauna between sauna and street',async()=>{
 const ghScene=new THREE.Scene();
 const outdoorDetailGroups=[];
 const mat=(color,extra={})=>new THREE.MeshStandardMaterial({color,...extra});
 const addMesh=(geom,material,group=ghScene)=>{const m=new THREE.Mesh(geom,material);group.add(m);return m;};
 const box=(x,y,z,w,d,h,material,angle=0,group=ghScene)=>{const m=addMesh(new THREE.BoxGeometry(w,d,h),material,group);m.position.set(x,y,z+h/2);m.rotation.z=angle;return m;};
 const cylinder=(x,y,z,r,h,material,group=ghScene,rt=r)=>{const m=addMesh(new THREE.CylinderGeometry(rt,r,h,16),material,group);m.rotation.x=Math.PI/2;m.position.set(x,y,z+h/2);return m;};
 const sphere=(x,y,z,r,material,scale=[1,1,1],group=ghScene)=>{const m=addMesh(new THREE.SphereGeometry(r,10,8),material,group);m.position.set(x,y,z);m.scale.set(...scale);return m;};
 const beam=(a,b,r,material,group=ghScene)=>{const a1=new THREE.Vector3(...a),b1=new THREE.Vector3(...b),d=b1.clone().sub(a1);const m=addMesh(new THREE.CylinderGeometry(r,r,d.length(),8),material,group);m.position.copy(a1.add(b1).multiplyScalar(.5));m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());return m;};
 const ghCode=
  section('function clipRingHalfPlane','const refStodolaMeta191')+'\n'+
  section('const greenhouse191Spec=(()=>{','for(const p of cutTerrainSurfaces')+'\n'+
  section('function buildGreenhouse191(spec){','function housePoint(')+'\n({greenhouse191Spec,greenhouse191,clipRingHalfPlane})';
 const {greenhouse191Spec,greenhouse191,clipRingHalfPlane}=runInNewContext(ghCode,{THREE,scene:ghScene,outdoorDetailGroups,mat,addMesh,box,cylinder,sphere,beam,Math});
 assert.ok(greenhouse191,'greenhouse-191 group must be created');
 assert.equal(greenhouse191.name,'greenhouse-191');
 assert.equal(greenhouse191.userData.entranceSide,'-x','entrance must be on -X gable');
 assert.equal(greenhouse191.userData.faces,'sauna','entrance must face the sauna');
 // Check 5m clear distance behind sauna back wall (x_sauna = +1.50) and placement between sauna and street (x_sauna = 22.75)
 const toSL=([wx,wy])=>{
  const dx=wx-greenhouse191Spec.saunaCenter[0],dy=wy-greenhouse191Spec.saunaCenter[1];
  return [dx*greenhouse191Spec.ux[0]+dy*greenhouse191Spec.ux[1],dx*greenhouse191Spec.uy[0]+dy*greenhouse191Spec.uy[1]];
 };
 const ghXs=greenhouse191Spec.ring.map(p=>toSL(p)[0]);
 const frontX=Math.min(...ghXs),backX=Math.max(...ghXs);
 assert.ok(Math.abs((frontX-1.50)-5.0)<.01,`greenhouse front gable must sit 5m behind sauna back wall (got ${(frontX-1.50).toFixed(3)}m)`);
 assert.ok(frontX>1.50&&backX<22.75,'greenhouse must lie between sauna and street');
 const parcel191=neighbors.parcels['191'].coordinates[0];
 const s2Ring=buildHouse191Stodola2(stodola191);
 const toW2=(x,y)=>iconPlanPoint(s2Ring.metadata,x,y,0).slice(0,2);
 const st2Footprint=[[0,0],[7.4973,0],[7.4973,3.51],[15.34,3.51],[15.34,12.71],[9.2,12.71],[9.2,16.59],[0,16.59]].map(([x,y])=>toW2(x,y));
 for(const pt of [...greenhouse191Spec.ring,...greenhouse191Spec.exclRing]){
  assert.ok(inside(pt,parcel191),'greenhouse and approach must stay inside parcel 191');
  assert.equal(inside(pt,stodola191GroundRing),false,'greenhouse must clear Stodoła 1 footprint');
  assert.equal(inside(pt,st2Footprint),false,'greenhouse must clear Stodoła 2 footprint');
  assert.equal(inside(pt,felicje191GroundRing),false,'greenhouse must clear Felicje footprint');
 }
 for(const part of ['greenhouse-entry-door','greenhouse-tomatoes','greenhouse-cucumbers','greenhouse-lettuce']){
  const obj=greenhouse191.getObjectByName(part);
  assert.ok(obj&&obj.children.length>0,part+' must exist inside greenhouse-191 with 3D meshes');
 }
 for(const cropName of ['greenhouse-tomatoes','greenhouse-cucumbers','greenhouse-lettuce']){
  const grp=greenhouse191.getObjectByName(cropName);
  let spheres=0,planes=0,tubes=0,lathes=0,meshes=0;
  grp.traverse(o=>{
   if(!o.isMesh)return;
   meshes++;
   if(o.geometry.type==='SphereGeometry')spheres++;
   if(o.geometry.type==='PlaneGeometry')planes++;
   if(o.geometry.type==='TubeGeometry')tubes++;
   if(o.geometry.type==='LatheGeometry')lathes++;
  });
  assert.equal(spheres,0,cropName+' must use realistic botanical geometry without SphereGeometry blobs');
  assert.ok(planes>0,cropName+' must include curved leaf foliage planes');
  if(cropName==='greenhouse-tomatoes'){
   assert.ok(tubes>=20&&lathes>=60&&meshes>=120,'tomatoes have sinuous stems, trusses, ribbed Lathe fruits & pinnate leaves');
  }else if(cropName==='greenhouse-cucumbers'){
   assert.ok(tubes>=20&&meshes>=60,'cucumbers have climbing vines, tendrils, curved ribbed cucumbers & palmate leaves');
  }else{
   assert.ok(planes>=150,'lettuce has 10 multi-layered ruffled leaf rosettes');
  }
 }
 // Verify woody bed 1 splits cleanly around greenhouse without overlapping it
 const html=await read('../trzy-domy-3d/standalone.html');
 const wp=JSON.parse(html.match(/const woodyPlantings\s*=\s*(\{[\s\S]*?\});/)[1]);
 let bed1=wp.parcels.find(p=>p.id==='191').beds[1].ring;
 bed1=clipRingHalfPlane(bed1,([x,y])=>(x-24.78)*0.681+(y-6.78)*0.733-1.2);
 bed1=clipRingHalfPlane(bed1,([x,y])=>(x-27.38)*(-0.717)+(y-3.28)*0.697-1.0);
 const splitBeds=[
  clipRingHalfPlane(bed1,p=>greenhouse191Spec.bedCutBeforeX-toSL(p)[0]),
  clipRingHalfPlane(bed1,p=>toSL(p)[0]-greenhouse191Spec.bedCutAfterX),
 ].filter(part=>part.length>=4);
 assert.equal(splitBeds.length,2,'woody bed 1 splits into front and back sections around greenhouse');
 for(const part of splitBeds)for(const pt of part)assert.equal(inside(pt,greenhouse191Spec.ring),false,'split woody bed must not overlap greenhouse');
});

test('Parcel /191 has interactive Milewski-style twin-chamber composter behind greenhouse',async()=>{
 const cScene=new THREE.Scene();
 const code=
  section('function clipRingHalfPlane','const refStodolaMeta191')+'\n'+
  section('const greenhouse191Spec=(()=>{','for(const p of cutTerrainSurfaces')+'\n'+
  section('function createCompost191(THREE,spec){','function housePoint(')+
  '\n({greenhouse191Spec,compost191Spec,compostBin191,clipRingHalfPlane})';
 const {greenhouse191Spec,compost191Spec,compostBin191,clipRingHalfPlane}=runInNewContext(code,{THREE,scene:cScene,Math});
 assert.ok(compostBin191,'compost-191 must be created');
 assert.equal(compostBin191.name,'compost-191');
 assert.equal(compostBin191.userData.parcel,'191');
 assert.equal(compostBin191.userData.chambers,2);
 assert.equal(compostBin191.userData.kind,'compost');
 for(const part of [
  'compost-191-pad','compost-ventilated-timber-slats','compost-frame','compost-in-chambers',
  'compost-lid-1','compost-lid-2','compost-extraction-door-1','compost-extraction-door-2',
 ]){
  assert.ok(compostBin191.getObjectByName(part),part+' must exist inside compost-191');
 }
 assert.equal(compostBin191.pickables.length,10,'2 lids (2 meshes each) + 2 hatches (3 meshes each)');
 const lid1=compostBin191.getObjectByName('compost-lid-1');
 const lid2=compostBin191.getObjectByName('compost-lid-2');
 const door1=compostBin191.getObjectByName('compost-extraction-door-1');
 const door2=compostBin191.getObjectByName('compost-extraction-door-2');
 assert.equal(compostBin191.interact(lid1.children[0]),true);
 assert.ok(Math.abs(lid1.rotation.x+1.30)<1e-6,'lid 1 opens');
 assert.equal(compostBin191.interact(lid1.children[0]),true);
 assert.equal(lid1.rotation.x,0,'lid 1 closes');
 assert.equal(compostBin191.interact(lid2.children[0]),true);
 assert.ok(Math.abs(lid2.rotation.x+1.30)<1e-6,'lid 2 opens');
 assert.equal(compostBin191.interact(door1.children[0]),true);
 assert.ok(Math.abs(door1.rotation.z+1.58)<1e-6,'hatch 1 swings open');
 assert.equal(compostBin191.interact(door2.children[0]),true);
 assert.ok(Math.abs(door2.rotation.z-1.58)<1e-6,'hatch 2 swings open');

 const parcel191=neighbors.parcels['191'].coordinates[0];
 const s2Ring=buildHouse191Stodola2(stodola191);
 const toW2=(x,y)=>iconPlanPoint(s2Ring.metadata,x,y,0).slice(0,2);
 const st2Footprint=[[0,0],[7.4973,0],[7.4973,3.51],[15.34,3.51],[15.34,12.71],[9.2,12.71],[9.2,16.59],[0,16.59]].map(([x,y])=>toW2(x,y));
 for(const pt of [...compost191Spec.footprint,...compost191Spec.serviceArea.ring]){
  assert.ok(inside(pt,parcel191),'composter and service pad must stay inside parcel 191');
  assert.equal(inside(pt,greenhouse191Spec.ring),false,'composter must clear greenhouse footprint');
  assert.equal(inside(pt,stodola191GroundRing),false,'composter must clear Stodoła 1 footprint');
  assert.equal(inside(pt,st2Footprint),false,'composter must clear Stodoła 2 footprint');
  assert.equal(inside(pt,felicje191GroundRing),false,'composter must clear Felicje footprint');
 }
 const html=await read('../trzy-domy-3d/standalone.html');
 const wp=JSON.parse(html.match(/const woodyPlantings\s*=\s*(\{[\s\S]*?\});/)[1]);
 const toSL=([wx,wy])=>{
  const dx=wx-greenhouse191Spec.saunaCenter[0],dy=wy-greenhouse191Spec.saunaCenter[1];
  return [dx*greenhouse191Spec.ux[0]+dy*greenhouse191Spec.ux[1],dx*greenhouse191Spec.uy[0]+dy*greenhouse191Spec.uy[1]];
 };
 let bed1=wp.parcels.find(p=>p.id==='191').beds[1].ring;
 bed1=clipRingHalfPlane(bed1,([x,y])=>(x-24.78)*0.681+(y-6.78)*0.733-1.2);
 bed1=clipRingHalfPlane(bed1,([x,y])=>(x-27.38)*(-0.717)+(y-3.28)*0.697-1.0);
 const afterBed=clipRingHalfPlane(bed1,p=>toSL(p)[0]-greenhouse191Spec.bedCutAfterX);
 for(const pt of afterBed)assert.equal(inside(pt,compost191Spec.serviceArea.ring),false,'split woody bed must clear composter pad');
 assert.ok(html.includes('compostBin191.pickables'),'pickWasteFeature includes compostBin191.pickables');
 assert.ok(html.includes('compostBin191.interact(handle)'),'tap handler interacts with compostBin191');
 assert.ok(html.includes("parcel:'compost-bin-191'"),'walk collision registers compost-bin-191 obstacle');
});
