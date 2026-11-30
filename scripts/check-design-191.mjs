import assert from 'node:assert/strict';
import test from 'node:test';
import {runInNewContext} from 'node:vm';

import {source as site, garden, house, load, neighbors, read, section, THREE} from './model-191-fixture.mjs';

const {addIconInterior}=await load(await read('../src/model/interior.js'));
const {addStodola191Interior,createPergolaFabric191}=await load(await read('../src/model/stodola-191.js'));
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
const {stodola191DrivewayPts,yaris191StodolaPose,terrace191Mesh,terrace191StodolaMesh,terrace191StodolaRing}=runInNewContext(
 section('let driveway191FelicjeMesh=','region(plot.terrace,')+
 '\n({stodola191DrivewayPts,yaris191StodolaPose,terrace191Mesh,terrace191StodolaMesh,terrace191StodolaRing})',
 {iconPlanPoint,stodola191,neighbors,region(){},surface:()=>new THREE.Group()});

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
  section(' const hideIds=new Set',' const clonedMats=');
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
 const context={THREE,inside,interior:model(),interior191:felicje,interior191Felicje:felicje,interior191Adapt:model(),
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
 assert.ok(Math.abs(area-47.142)<.001,'The L-shaped terrace covers 47.142 m²');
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
 const setupMaps=runInNewContext((await read('../src/model/map-layers.js'))+'\nsetupMapLayers',{mapGroundGeometry});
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
 assert.equal(await read('../src/model/felicje-191.js'),await read('../trzy-domy-3d/felicje-191.js'));
 assert.equal(await read('../src/model/felicje-adaptacja-191.js'),await read('../trzy-domy-3d/felicje-adaptacja-191.js'));
 assert.notEqual(stodola191InteriorData,interiorData);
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
