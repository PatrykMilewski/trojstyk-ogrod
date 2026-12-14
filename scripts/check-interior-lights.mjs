import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const read = f => readFile(new URL(f,import.meta.url),'utf8');
const load = code => import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
const html = await read('../trzy-domy-3d/standalone.html');
const imports = JSON.parse(html.split('<script type="importmap">')[1].split('</script>')[0]).imports;
const THREE = await load(Buffer.from(imports.three.split(',')[1],'base64').toString().replaceAll("'three/core'","'"+imports['three/core']+"'"));
const {createInteriorLightBudget} = await load(await read('../src/model/interior-light-budget.js'));

test('E-01 to E-05 use real outlets, room light groups, six roof drops and both storeys',async()=>{
 const marker='const [source,garden,house,neighbors]=';
 const [,,house]=JSON.parse(html.slice(html.indexOf(marker)+marker.length,html.indexOf(';\nconst landscaping=')));
 const data=JSON.parse(await read('../trzy-domy-3d/interior-data.json'));
 const {addIconInterior}=await load(await read('../src/model/interior.js'));
 const {createIndoorServices}=await load(await read('../src/model/indoor-services.js'));
 const interior=addIconInterior({THREE,scene:new THREE.Scene(),house,data});
 const {batchStaticInteriorDetails}=await load(await read('../src/model/static-detail-batches.js'));
 const positions=data.electrical.points.map((_,i)=>interior.group.getObjectByName('loft-fixture-'+i+'-frame').position.clone());
 batchStaticInteriorDetails(THREE,interior.group);
 const system=createIndoorServices(THREE,interior,data).getObjectByName('power');
 const get=id=>system.getObjectByName(id),find=id=>interior.group.getObjectByName(id);
 const matching=(level,prefix)=>get('power-'+level).children.filter(o=>o.name.startsWith(prefix));
 const markers=system.children.flatMap(level=>level.children.filter(item=>item.name.startsWith('e-loft-')));
 assert.equal(markers.length,data.electrical.points.length);
 for(const [i,{room}] of data.electrical.points.entries()){
  const marker=get('e-loft-'+i);
  assert(marker.position.equals(positions[i]),'point '+i+' matches its physical frame');
  assert.equal(marker.userData.room,room);
  assert.equal(marker.parent.name,room.startsWith('1.')?'power-upper':'power-ground');
 }
 for(const [level,n] of [['ground',6],['upper',3]]){
  const switches=matching(level,'e-shade-');
  assert.equal(switches.length,n);
  assert(switches.every(o=>o.userData.circuit===218));
 }
 for(const [type,count] of [['floor',2],['outdoor',4]]){
  const outlets=matching('ground','e-'+type+'-outlet-');
  assert.equal(outlets.length,count);
  for(const item of outlets){
   const plate=find(item.name.slice(2));
   assert.equal(item.userData.circuit,plate.userData.circuit);
   assert(item.position.equals(plate.position));
   assert.equal(item.geometry.parameters.openEnded,false);
  }
 }
 assert.equal(matching('upper','lps-rod-').length,3);
 assert.equal(matching('ground','lps-zk-').length,6);
 for(let i=0;i<3;i++)assert.equal(find('lightning-rod-'+i).geometry.parameters.height,.5);
 for(let i=1;i<=6;i++)assert.deepEqual(get('lps-upper-'+i).userData.to,get('lps-down-'+i).userData.from);
 assert.deepEqual(get('lps-foundation').userData.from,get('lps-foundation').userData.to);
 assert.deepEqual(get('e-riser-221').userData.to,get('e-feed-221').userData.from);
 const motor=find('garage-door-moto-head');
 motor.geometry.computeBoundingBox();
 const end=new THREE.Vector3(...get('e-feed-227').userData.to);
 assert(motor.geometry.boundingBox.clone().translate(motor.position).containsPoint(end),'circuit 227 reaches the door operator');
 for(const id of [201,212,204,225,227,301])assert.equal(get('e-feed-'+id).userData.circuit,id);
 for(const level of system.children)for(const o of level.children){
  if(o.geometry)assert(o.geometry.attributes.position.array.every(Number.isFinite),o.name);
 }
});

test('orbit zoom and walking use nearby lamps across transformed buildings and restore their intensity',()=>{
 const site=new THREE.Group(), groups=[];
 for(const x of [4,54]){
  const g=new THREE.Group();site.add(g);g.position.x=x;g.scale.x=-1;groups.push(g);
  for(const dx of [0,2,4,7,9,12]){
   const lamp=new THREE.PointLight(0xffffff,12,5);g.add(lamp);lamp.position.set(dx,0,2);
  }
 }
 const update=createInteriorLightBudget(THREE,groups),target=new THREE.Vector3(4,0,2);
 const cam=new THREE.OrthographicCamera(-40,40,40,-40);update(cam,target);
 assert(groups.every(g=>g.children.every(l=>!l.visible)));
 cam.zoom=5;update(cam,target);assert.equal(groups[0].children[0].intensity,12);
 const walk=new THREE.PerspectiveCamera();walk.position.set(54,0,2);update(walk,target);
 assert(groups[0].children.every(l=>!l.visible));assert.equal(groups[1].children[0].intensity,12);
 assert.equal(groups[1].children.filter(l=>l.visible).length,4);
 walk.position.x=400;update(walk,target);assert(groups.every(g=>g.children.every(l=>!l.visible)));
 walk.position.set(54,0,2);update(walk,target,false);
 assert(groups.every(g=>g.children.every(l=>!l.visible&&l.intensity===0)));
 update(walk,target,true);
 assert.equal(groups[1].children[0].visible,true);
 assert.equal(groups[1].children[0].intensity,12);
});
