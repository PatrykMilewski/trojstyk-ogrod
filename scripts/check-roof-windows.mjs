import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
const load=source=>import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
const html=await readFile(new URL('../trzy-domy-3d/standalone.html',import.meta.url),'utf8');
const imports=JSON.parse(html.split('<script type="importmap">')[1].split('</script>')[0]).imports;
const THREE=await load(Buffer.from(imports.three.split(',')[1],'base64').toString('utf8').replaceAll("'three/core'",`'${imports['three/core']}'`));
const moduleSource=await readFile(new URL('../src/model/roof-windows.js',import.meta.url),'utf8');
const {roofWindowOpenings,cutRoofGeometry,clipRoofSeam,createRoofWindowGlazing}=await load(moduleSource);
const marker='const [source,garden,house,neighbors]=';
const start=html.indexOf(marker)+marker.length;
const [,,house,neighbors]=JSON.parse(html.slice(start,html.indexOf(';\nconst landscaping=',start)));
const openings=roofWindowOpenings(house,neighbors);
const models=[{...house,parcel:'193'},...neighbors.houses];
const roofs=model=>model.meshes.filter(m=>m.kind==='roof');
function geometry(part){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(part.vertices.flat(),3));g.setIndex(part.faces.flatMap(f=>f.slice(1,-1).flatMap((_,i)=>[f[0],f[i+1],f[i+2]])));return g;}
const material=new THREE.MeshBasicMaterial({side:THREE.DoubleSide});
const meshes=(model,cut)=>roofs(model).map(p=>new THREE.Mesh(cut?cutRoofGeometry(THREE,geometry(p),openings.filter(o=>o.parcel===model.parcel)):geometry(p),material));
function hits(objects,p,d=[0,0,-1],far=30){const ray=new THREE.Raycaster(new THREE.Vector3(...p),new THREE.Vector3(...d).normalize(),0,far);return ray.intersectObjects(objects,false);}
const interpolate=(a,b,t)=>a.map((v,k)=>v+(b[k]-v)*t);
function sample(opening,u,v){const p=opening.vertices;return interpolate(interpolate(p[0],p[1],u),interpolate(p[3],p[2],u),v);}

test('source regression reproduces opaque roof blockers behind every original rooflight',()=>{
  for(const model of models)for(const opening of openings.filter(o=>o.parcel===model.parcel)){
    const p=opening.center;assert(hits(meshes(model,false),[p[0],p[1],p[2]+3]).length,`source overlay was unexpectedly open: /${model.parcel} ${opening.id}`);
  }
});

test('all fourteen roof windows are real openings, with transparent non-shadow-casting glazing',()=>{
  assert.equal(openings.length,14);assert.equal(openings.filter(o=>o.parcel==='193').length,8);
  assert.equal(openings.filter(o=>o.parcel==='191').length,6);assert.equal(openings.filter(o=>o.parcel==='190').length,0);
  for(const model of models){const cut=meshes(model,true),original=meshes(model,false);
    for(const opening of openings.filter(o=>o.parcel===model.parcel)){
      for(const u of [.1,.3,.5,.7,.9])for(const v of [.1,.3,.5,.7,.9]){
        const p=sample(opening,u,v);assert(hits(original,[p[0],p[1],p[2]+2]).length,`${opening.id} extends outside original roof`);assert.equal(hits(cut,[p[0],p[1],p[2]+2]).length,0,`${opening.id} blocked at ${u},${v}`);
      }
      const glass=createRoofWindowGlazing(THREE,opening);assert.equal(glass.castShadow,false);assert(glass.material.transparent);assert(glass.material.opacity<.3);assert.equal(glass.material.depthWrite,false);
    }
  }
});

test('roof remains solid outside openings over a dense XY ray grid',()=>{
  for(const model of models){const original=meshes(model,false),cut=meshes(model,true),own=openings.filter(o=>o.parcel===model.parcel);let solid=0;
    const vertices=roofs(model).flatMap(m=>m.vertices);if(!vertices.length)continue;
    for(let x=Math.min(...vertices.map(p=>p[0]))+.113;x<Math.max(...vertices.map(p=>p[0]));x+=.213)for(let y=Math.min(...vertices.map(p=>p[1]))+.097;y<Math.max(...vertices.map(p=>p[1]));y+=.217){
      const p=[x,y,12],before=hits(original,p).length>0,after=hits(cut,p).length>0;
      const inOpening=own.some(o=>o.ring.every((a,i)=>{const b=o.ring[(i+1)%4];return (b[0]-a[0])*(y-a[1])-(b[1]-a[1])*(x-a[0])>1e-5;}));
      assert.equal(after,before&&!inOpening,`/${model.parcel} unexpected roof change at ${x},${y}`);if(after)solid++;
    }
    assert(solid>100);
  }
});

test('lining cuts work through transformed local geometry and transmit oblique sun rays',()=>{
  const model=models[0],own=openings.filter(o=>o.parcel==='193');
  const matrix=new THREE.Matrix4().makeRotationZ(.78);matrix.setPosition(12,-6,0);const inverse=matrix.clone().invert();
  const lining=roofs(model).map(part=>{const local=geometry(part);local.applyMatrix4(new THREE.Matrix4().makeTranslation(0,0,-.045));local.applyMatrix4(inverse);const m=new THREE.Mesh(cutRoofGeometry(THREE,local,own,matrix),material);m.applyMatrix4(matrix);m.updateMatrixWorld();return m;});
  for(const opening of own){const p=opening.center;assert.equal(hits(lining,[p[0],p[1],p[2]+1],[0,0,-1],3).length,0,opening.id);
    const origin=[p[0]-.25,p[1]-.2,p[2]+1];assert.equal(hits(lining,origin,[.25,.2,-1],2).length,0,`${opening.id} oblique lining ray`);
  }
});

test('actual Icon interior lining callback opens every window through both real roof layers',async()=>{
  const {addIconInterior}=await load(await readFile(new URL('../src/model/interior.js',import.meta.url),'utf8'));
  const data=JSON.parse(await readFile(new URL('../trzy-domy-3d/interior-data.json',import.meta.url),'utf8'));
  const own=openings.filter(o=>o.parcel==='193');let calls=0;
  const original=addIconInterior({THREE,scene:new THREE.Scene(),house,data});
  const cut=addIconInterior({THREE,scene:new THREE.Scene(),house,data,cutRoof:(geometry,matrix)=>{
    calls++;return cutRoofGeometry(THREE,geometry,own,matrix);
  }});
  original.group.updateMatrixWorld(true);cut.group.updateMatrixWorld(true);
  const linings=interior=>interior.group.children.filter(m=>m.name.startsWith('interior-roof-lining-'));
  const liningNames=linings(cut).map(mesh=>mesh.name);
  assert.equal(calls,liningNames.length,'Every finished lining is cut for skylights');
  assert.equal(new Set(liningNames).size,calls,'Each lining has its own finish segment');
  const sourceIds=roofs(models[0]).map(part=>part.id).sort();
  const linedIds=liningNames.map(name=>name.slice('interior-roof-lining-'.length).replace(/-(living|bedroom)$/,''));
  assert.deepEqual([...new Set(linedIds)].sort(),sourceIds,'Every original roof face has an interior lining');
  const bedroomHits=(x,y)=>{
    const [wx,wy]=cut.localToWorld([x,y]);
    return hits(linings(cut),[wx,wy,3.22],[0,0,1],6);
  };
  const oak=bedroomHits(12,11)[0].object.material;
  assert.equal(oak.name,'Honey oak bedroom ceiling panels');
  const suite=data.rooms.find(r=>r.id==='1.8').box;
  const left=suite[0],front=suite[1],right=14.64-.50,back=12.71-.50;
  for(const x of [left+.005,10.77,12.11,13.54,right-.005])for(const y of [front+.005,8.37,8.55,10.91,back-.005]){
    const sample=bedroomHits(x,y);
    assert.equal(sample.length,1,'One finish over the bedroom');
    assert.equal(sample[0].object.material,oak,'Both slopes reach the four built wall faces');
    assert(Math.abs(sample[0].uv.x-(x-left)/(right-left))<1e-5,'Grain across the room');
    assert(Math.abs(sample[0].uv.y-(y-front)/(back-front))<1e-5,'Continuous grain along the slope after clipping');
  }
  for(const [x,y] of [[left-.01,9],[10.55,front-.01],[13.05,7.4],[right+.01,11],[12,back+.01]]){
    const sample=bedroomHits(x,y);
    assert(sample.length>=1);
    assert.equal(sample[0].object.material.color.getHex(),0xede8df,'Neutral lining outside the bedroom');
  }
  const combined=[...meshes(models[0],true),...linings(cut)];
  for(const opening of own){const p=opening.center;
    assert(hits(linings(original),[p[0],p[1],p[2]+1],[0,0,-1],2).length,`${opening.id}: original actual lining did not block`);
    for(const [offset,direction] of [[[0,0,1],[0,0,-1]],[[-.25,-.2,1],[.25,.2,-1]],[[.25,.2,1],[-.25,-.2,-1]]]){
      const origin=p.map((v,i)=>v+offset[i]);
      assert.equal(hits(combined,origin,direction,2).length,0,`${opening.id}: actual roof or lining blocks sun`);
    }
  }
  assert(html.includes('const sharedRoofCuts=[...roofOpenings,...rainRoofCuts193(house.metadata,iconPlanPoint)];'));
  assert(html.includes('const liningCuts193=sharedRoofCuts.filter(o=>o.parcel==="193");'));
  assert(html.includes('cutRoof:(geometry,matrix)=>cutRoofGeometry(THREE,geometry,liningCuts193,matrix)'),
    'generated model must pass the real lining cut callback');
});

test('finished attic slopes, collar height and eight skylight reveals follow the sections',async()=>{
  const {addIconInterior}=await load(await readFile(new URL('../src/model/interior.js',import.meta.url),'utf8'));
  const data=JSON.parse(await readFile(new URL('../trzy-domy-3d/interior-data.json',import.meta.url),'utf8'));
  const own=openings.filter(o=>o.parcel==='193');
  const interior=addIconInterior({THREE,scene:new THREE.Scene(),house,data,cutRoof:(g,m)=>cutRoofGeometry(THREE,g,own,m)});
  interior.group.updateMatrixWorld(true);
  const lining=interior.group.children.filter(m=>m.name.startsWith('interior-roof-lining-'));
  const close=(a,b)=>assert(Math.abs(a-b)<1e-4,`${a} versus ${b}`);
  assert.deepEqual(data.atticSection.flatCeilingRoomIds,['1.2','1.5','1.6','1.7']);
  const samples=[
    ['front bedroom 1.1',4.25,2.03,7.73],['family bathroom 1.2',4,4.55,5.86],
    ['child bedroom 1.3',3.9,7.5,7.38],['entry corridor 1.4',5.5,4.8,5.82],
    ['corridor beside the sloped roof',6.15,3.76,5.82],['inside corridor mouth',5.5,7.95,5.82],
    ['open side of corridor mouth',5.5,7.97,7.24],['beside gallery glass',5.5,10.20,6.48],
    ['mezzanine 1.4',7.5,8.6,7.59],['laundry 1.5',7.25,7.2,5.86],
    ['private bathroom 1.6',10.45,7.03,5.86],['dressing room 1.7',12.05,7.03,5.86],
    ['suite 1.8',11.8,8.77,7.42],['stairwell',8.6,9.8,6.39],['living void',4.25,14.3,7.73-.15*Math.SQRT2],
    ['knee wall',.50,.84,3.98],['main eaves',1.12,.84,4.60],['main slope',1.92,.84,5.40],
    ['wing eaves',12,11.59,4.60],['wing slope',12,10.79,5.40],['low laundry extension',6.58,4.03,5.40]
  ];
  for(const [label,x,y,z] of samples){
    const [wx,wy]=interior.localToWorld([x,y]);
    const surface=hits(lining,[wx,wy,3.21],[0,0,1],5)[0];
    assert.ok(surface,label+' has a visible roof lining');
    assert.ok(Math.abs(interior.navigation.ceilingHeight([wx,wy])-z)<1e-4,label+' walk height');
    assert.ok(Math.abs(surface.point.z-z)<1e-4,label+' visible height');
  }
  const corridor=data.atticSection.corridorCeilingBox;
  const wall=id=>data.walls.find(w=>w.id===id);
  const west=wall('u-room2-hall'),east=wall('u-laundry-hall'),end=wall('u-room1'),suite=wall('u-suite-front');
  [west.a[0]+west.thickness/2,end.a[1]+end.thickness/2,east.a[0]-east.thickness/2,suite.a[1]+suite.thickness/2]
    .forEach((face,i)=>close(corridor[i],face));
  const header=interior.group.getObjectByName('attic-corridor-header');
  const [left,,right,mouth]=corridor;
  const intoHall=new THREE.Vector3(0,-1,0).transformDirection(interior.group.matrix).toArray();
  for(const x of [left+.005,(left+right)/2,right-.005]){
    const ray=z=>hits([header],interior.localToWorld([x,mouth+.15,z]),intoHall,.3);
    assert.equal(ray(5.81).length,0,'Corridor entrance stays open below its ceiling');
    for(const z of [5.83,7.22])close(ray(z)[0].distance,.15);
    assert.equal(ray(7.24).length,0,'The infill stops at the roof lining');
  }
  const canopy=interior.group.getObjectByName('light-fixture-upper-hall-canopy');
  const up=new THREE.Vector3(0,1,0).applyQuaternion(canopy.quaternion);
  close(up.z,1);close(canopy.position.z+.0125,5.82);
  const object=id=>interior.group.getObjectByName(id);
  const gardenReturn=object('living-gable-plaster-return'),glass=object('garden-gable-glass-0');
  const alongY=new THREE.Vector3(0,1,0).transformDirection(interior.group.matrix).toArray();
  for(const x of [1.01,2.4,3.8,4.25,4.92,6.1,7.49]){
    const top=7.16-Math.abs(x-4.25);
    const toGarden=(part,z)=>hits([part],interior.localToWorld([x,16,z]),alongY,1.3);
    const visible=toGarden(glass,top-.004);
    assert(visible.length);
    assert.equal(toGarden(gardenReturn,top-.004).length,0,'Plaster does not mask the pane');
    const roof=hits(lining,interior.localToWorld([x,16.86,3.3]),[0,0,1],5)[0];
    close(roof.point.z-top,.57-.15*Math.SQRT2);
    for(const z of [top+.002,roof.point.z-.002])close(toGarden(gardenReturn,z)[0].distance,visible[0].distance);
    assert.equal(toGarden(gardenReturn,roof.point.z+.002).length,0,'Return stops at D02');
  }
  for(const x of [.9,3.55,4.21,6.2,7.55]){
    const z=interior.navigation.ceilingHeight(interior.localToWorld([x,10.32]));
    const transition=hits(lining,interior.localToWorld([x,10.22,z+.10]),alongY,.25);
    close(transition[0].distance,.10);
  }
  const frame=object('living-frame-heb180');
  frame.geometry.computeBoundingBox();
  close(frame.geometry.boundingBox.getCenter(new THREE.Vector3()).applyMatrix4(frame.matrix).y,12.64);
  close(hits([frame],interior.localToWorld([4.25,12.64,4]),[0,0,1])[0].point.z,5.84);
  for(const i of [0,1]){
    const purlin=object('living-purlin-pl3-'+i);
    const size=purlin.geometry.parameters;
    close(size.width,.14);close(size.height,4.99);close(size.depth,.28);
    close(purlin.position.z-size.depth/2,6.06);
  }
  for(const opening of own){
    const reveal=createRoofWindowGlazing(THREE,opening).getObjectByName(opening.id+'-reveal');
    assert(reveal?.castShadow && reveal.receiveShadow);
    for(let i=0;i<4;i++){
      const p=opening.vertices[i],v=new THREE.Vector3().fromBufferAttribute(reveal.geometry.attributes.position,6*i+5);
      close(p[0],v.x);close(p[1],v.y);close(v.z,interior.navigation.ceilingHeight(p));
      assert(p[2]-v.z>.58 && p[2]-v.z<.65);
    }
  }
});

test('Icon skylights follow A05 and A09 and meet the physical roof',async()=>{
  const interior=JSON.parse(await readFile(new URL('../trzy-domy-3d/interior-data.json',import.meta.url),'utf8'));
  const own=openings.filter(o=>o.parcel==='193');
  assert.deepEqual(own.map(o=>o.roomId),['1.1','1.2','1.3','1.3','1.3','1.5','1.6','1.7']);
  assert(own.every(o=>o.widthM===.78 && o.heightM===1.60));
  assert.deepEqual(own.map(o=>o.localCenter),[[7.22,1.71],[1.07,4.69],[1.07,7.10],[1.07,8],[1.07,8.9],
    [8.27,5.48],[10.43,5.48],[12.91,5.48]]);
  const original=meshes(models[0],false);
  const {addIconInterior}=await load(await readFile(new URL('../src/model/interior.js',import.meta.url),'utf8'));
  const roomPlacement=addIconInterior({THREE,scene:new THREE.Scene(),house,data:interior}).group.matrix.clone().invert();
  for(const o of own){
    const [left,front,right,back]=interior.rooms.find(room=>room.id===o.roomId).box;
    for(const [x,y,z] of o.vertices){
      const [u,v]=new THREE.Vector3(x,y,z).applyMatrix4(roomPlacement).toArray();
      assert(u>=left&&u<=right&&v>=front&&v<=back, o.id+' outside its room');
      const hit=hits(original,[x,y,12])[0];
      assert(hit&&Math.abs(z-hit.point.z-.045)<.002,o.id+' glazing detached from roof plane');
    }
  }
  const row=own.filter(o=>o.roomId==='1.3');
  assert(row.every(o=>o.localCenter[0]===row[0].localCenter[0]));
  assert(own.filter(o=>['1.5','1.6','1.7'].includes(o.roomId)).every(o=>o.localCenter[1]===own.at(-1).localCenter[1]));
  assert(html.includes("if(opening.parcel==='193')windowFrame({id:opening.id+'-frame',points:[...opening.vertices,opening.vertices[0]]}"));
  assert(!html.includes("garden-pier|main-rooflight|cross-rooflight"));
});

test('roof seams avoid all apertures',()=>{
  for(const model of models)for(const seam of (model.lines||[]).filter(l=>l.kind==='roof-seam'))for(const segment of clipRoofSeam(seam.points,openings.filter(w=>w.parcel===model.parcel))){
    const p=interpolate(...segment,.5);assert(!openings.filter(w=>w.parcel===model.parcel).some(w=>w.ring.every((a,i)=>{const b=w.ring[(i+1)%4];return (b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0])>1e-6;})),'seam crosses aperture');
  }
});

test('generated standalone model embeds the exact roof-window implementation',()=>{
  assert(html.includes(moduleSource.replaceAll('export ','')));
});


test('all roof-window positions and dimensions match the frozen registry',async()=>{
 const registry=JSON.parse(await readFile(new URL('../trzy-domy-3d/model-dimensions.json',import.meta.url),'utf8'));
 assert.deepEqual(registry.roofWindows.openings,openings);
});

test('12 SW and 8 SE modules fit the actual Icon roof, every rooflight, seam and mounting stack',async()=>{
  const {addIconInterior}=await load(await readFile(new URL('../src/model/interior.js',import.meta.url),'utf8'));
  const data=JSON.parse(await readFile(new URL('../trzy-domy-3d/interior-data.json',import.meta.url),'utf8'));
  const {group}=addIconInterior({THREE,scene:new THREE.Scene(),house,data});
  group.updateMatrixWorld(true);
  const instances=name=>{
    const mesh=group.getObjectByName(name);
    mesh.geometry.computeBoundingBox();
    return Array.from({length:mesh.count},(_,i)=>{
      const transform=new THREE.Matrix4();mesh.getMatrixAt(i,transform);transform.premultiply(mesh.matrixWorld);
      return {transform,inverse:transform.clone().invert(),box:mesh.geometry.boundingBox};
    });
  };
  const panels=instances('pv-module-frames'),cells=instances('pv-module-cells');
  const rails=instances('pv-mounting-rails'),feet=instances('pv-roof-feet'),clamps=instances('pv-frame-clamps');
  const close=(actual,expected)=>assert(Math.abs(actual-expected)<.001,`${actual} differs from ${expected}`);
  const point=(instance,x,y,z)=>new THREE.Vector3(x,y,z).applyMatrix4(instance.transform);
  const normal=instance=>new THREE.Vector3(0,0,1).transformDirection(instance.transform);
  const contains=(instance,p)=>instance.box.clone().expandByScalar(.0001).containsPoint(p.clone().applyMatrix4(instance.inverse));
  const roof=meshes(models[0],true),inverse=group.matrixWorld.clone().invert();
  const apertures=openings.filter(o=>o.parcel==='193').map(o=>new THREE.Box3().setFromPoints(
    o.vertices.map(p=>new THREE.Vector3(...p).applyMatrix4(inverse))));
  const seams=house.lines.filter(l=>l.kind==='roof-seam').flatMap(l=>clipRoofSeam(l.points,openings.filter(o=>o.parcel==='193'))
    .map(pair=>new THREE.Line3(...pair.map(([x,y,z])=>new THREE.Vector3(x,y,z-.012)))));
  const size=panels[0].box.getSize(new THREE.Vector3());
  close(size.x,1.134);close(size.y,1.961);close(size.z,.030);
  assert.equal(cells.length,panels.length);
  assert.equal(panels.length*group.getObjectByName('pv-module-frames').userData.powerWp,10000);
  const counts={SW:0,SE:0},footprints=[];
  for(const [i,panel] of panels.entries()){
    const up=normal(panel),azimuth=(Math.atan2(up.x,up.y)*180/Math.PI+360)%360;
    const face=azimuth>180?'SW':'SE';counts[face]++;
    close(azimuth,face==='SW'?223.5312:133.5312);
    close(Math.acos(up.z),Math.atan2(4.23,4.25));
    const delta=point(cells[i],0,0,0).sub(point(panel,0,0,0));
    close(delta.length(),.0128);close(delta.dot(up),.0128);
    const footprint=new THREE.Box2();
    for(const x of [-size.x/2,0,size.x/2])for(const y of [-size.y/2,0,size.y/2]){
      const back=point(panel,x,y,-size.z/2);
      const hit=hits(roof,back.toArray(),up.clone().negate().toArray(),.12)[0];
      assert(hit,'Panel over roof edge or window');close(hit.distance,.09);
      const local=hit.point.clone().applyMatrix4(inverse);
      if(face==='SW')assert(local.x>1.95 && local.x<3.81 && local.y>3.1 && local.y<15.6);
      else assert(local.x>9.93 && local.x<14 && local.y>8.95 && local.y<12.25,'SE external wing edge and valley setbacks');
      footprint.expandByPoint(new THREE.Vector2(local.x,local.y));
    }
    for(const a of apertures)assert(!footprint.intersectsBox(new THREE.Box2(
      new THREE.Vector2(a.min.x-.2,a.min.y-.2),new THREE.Vector2(a.max.x+.2,a.max.y+.2))),'Rooflight clearance');
    assert(footprints.every(other=>!other.intersectsBox(footprint)),'Overlapping PV modules');
    footprints.push(footprint);
    for(const x of [-1,1])for(const y of [-.520,.520]){
      const lip=x*(size.x/2-.006);
      assert.equal(rails.filter(rail=>contains(rail,point(panel,lip,y,-.015))).length,1,'Crossbeam supports the frame');
      assert.equal(clamps.filter(clamp=>contains(clamp,point(panel,lip,y,.017))).length,1,'Clamp grips the frame');
    }
  }
  assert.deepEqual(counts,{SW:12,SE:8});assert.equal(rails.length,16);assert.equal(feet.length,40);assert.equal(clamps.length,56);
  for(const foot of feet){
    const base=point(foot,0,0,-.0275),up=normal(foot),start=base.clone().addScaledVector(up,.05);
    const hit=hits(roof,start.toArray(),up.clone().negate().toArray(),.06)[0];
    assert(hit,'Mount contact requires solid roof');close(hit.distance,.05);
    assert(seams.some(seam=>seam.closestPointToPoint(base,true,new THREE.Vector3()).distanceTo(base)<.001),'Foot hugs a real roof seam');
    assert.equal(rails.filter(rail=>contains(rail,point(foot,0,0,.0275))).length,1,'Foot contacts rail underside');
  }
  for(const rail of rails)assert(feet.filter(foot=>contains(rail,point(foot,0,0,.0275))).length>=2,'Rail rests on multiple feet');
});

test('eight independent exterior screens and interior blackout blinds follow only the /193 roof glazing', async () => {
  const {createRoofBlinds193} = await load(moduleSource);
  const modelSource = await readFile(new URL('../src/model/interior.js',import.meta.url), 'utf8');
  const {iconVisiblePick, addIconInterior} = await load(modelSource + '\nexport {iconVisiblePick};');
  const scene = new THREE.Scene();
  for (const opening of openings) scene.add(createRoofWindowGlazing(THREE, opening));
  const controls = createRoofBlinds193(THREE, scene, openings, roots => iconVisiblePick({THREE, scene}, roots));
  const getBlind = opening => scene.getObjectByName(opening.id + '-blind');
  const getScreen = opening => scene.getObjectByName(opening.id + '-screen');
  const own = openings.filter(o => o.parcel === '193');
  assert.equal(own.length, 8);
  assert(openings.filter(o => o.parcel !== '193').every(o => !getBlind(o) && !getScreen(o)));
  const ray = new THREE.Raycaster();
  const camera = new THREE.PerspectiveCamera(62, 1, .02, 10);
  const advance = () => controls.update(performance.now() + 1000);
  function rayThrough(blind, x, y, direction) {
    const point = blind.localToWorld(new THREE.Vector3(x, y, 0));
    ray.set(point.clone().addScaledVector(direction, -.3), direction);
    return ray.intersectObjects(blind.children.filter(mesh => mesh.visible), false);
  }
  for (const opening of own) {
    const blind = getBlind(opening), glass = blind.parent;
    scene.updateMatrixWorld(true);
    const normal = new THREE.Vector3(0, 0, 1).transformDirection(blind.matrixWorld);
    const fabric = blind.getObjectByName(blind.name + '-fabric');
    assert.equal(fabric.visible, false);
    assert.equal(fabric.material.transparent, false);
    assert.equal(fabric.castShadow, true);
    for (const p of opening.vertices) {
      const q = blind.worldToLocal(new THREE.Vector3(...p));
      assert(Math.abs(q.z - .073 * normal.z) < 1e-6, 'The entire fabric is parallel to and below the glazing');
    }
    const target = new THREE.Vector3(...opening.center);
    camera.position.copy(target).addScaledVector(normal, -.6);
    camera.lookAt(target);
    const tap = () => controls.toggleAt({x: 0, y: 0}, camera);
    const down = new THREE.Vector3(0, 0, -1);
    for (const y of [.12, .5, .95, 1.54]) for (const x of [-.35, 0, .35]) {
      assert.equal(rayThrough(blind, x, y, normal).length, 0, 'Open blind gives a clear view');
    }
    const blocker = new THREE.Mesh(new THREE.SphereGeometry(.12), material);
    blocker.position.copy(camera.position).lerp(target, .5);
    scene.add(blocker);
    assert.equal(tap(), false, 'An intervening opaque object prevents operating the blind');
    scene.remove(blocker);
    const screen = getScreen(opening), mesh = screen.getObjectByName(screen.name + '-fabric');
    assert.equal(mesh.visible,false);
    assert(mesh.material.transparent && mesh.material.alphaMap);
    for(const p of opening.vertices) {
      const q = screen.worldToLocal(new THREE.Vector3(...p));
      assert(q.z < -.035, 'Exterior mesh clears the glazing frame');
    }
    assert(tap(), 'Glazing operates the exterior screen');
    assert(advance());
    assert.equal(screen.userData.extension,1);
    assert.equal(blind.userData.extension,0);
    assert(own.filter(o => o!==opening).every(o => getScreen(o).userData.extension===0));
    scene.updateMatrixWorld(true);
    for (const x of [-.35,0,.35]) for (const y of [.12,.8,1.54]) {
      assert(rayThrough(screen,x,y,normal).some(hit=>hit.object===mesh), 'Mesh covers the opening');
    }
    camera.position.copy(target).addScaledVector(normal,.6);
    camera.lookAt(target);
    assert(tap(), 'Exterior screen retracts from outdoors');
    assert(advance());
    assert.equal(mesh.visible,false);
    camera.position.copy(target).addScaledVector(normal,-.6);
    camera.lookAt(blind.getObjectByName(blind.name+'-grip').getWorldPosition(new THREE.Vector3()));
    assert(tap(), 'Handle still operates the inside blackout blind');
    controls.update(performance.now() + 220);
    assert(blind.userData.extension > .2 && blind.userData.extension < .9);
    camera.lookAt(blind.localToWorld(new THREE.Vector3(0,.15,0)));
    assert(tap(), 'Reverse the blind while it is moving');
    assert(advance());
    assert.equal(blind.userData.extension, 0);
    camera.lookAt(blind.getObjectByName(blind.name+'-grip').getWorldPosition(new THREE.Vector3()));
    assert(tap());
    camera.lookAt(target);
    assert(advance());
    assert.equal(blind.userData.extension, 1);
    assert.equal(controls.update(performance.now() + 1200), false);
    assert(own.filter(o => o !== opening).every(o => getBlind(o).userData.extension === 0));
    assert.equal(fabric.visible, true);
    assert.equal(glass.castShadow, false);
    scene.updateMatrixWorld(true);
    const reveal = glass.getObjectByName(opening.id + '-reveal');
    const blockers = [...blind.children, reveal].filter(mesh => mesh.visible && mesh.castShadow);
    for (const u of [.001,.015,.1,.5,.9,.985,.999]) for (const v of [.001,.015,.1,.5,.9,.985,.999]) {
      const p = new THREE.Vector3(...sample(opening, u, v));
      for (const direction of [down, normal.clone().negate(), down.clone().addScaledVector(normal, -.4).normalize()]) {
        ray.set(p.clone().addScaledVector(direction, -.01), direction);
        assert(ray.intersectObjects(blockers, false).length > 0, opening.id + ' closed blind leaks direct light at ' + [u,v]);
      }
    }
    assert(tap(), 'Closed fabric is operable');
    assert(advance());
    assert.equal(blind.userData.extension, 0);
    assert.equal(fabric.visible, false);
  }
  const data = JSON.parse(await readFile(new URL('../trzy-domy-3d/interior-data.json', import.meta.url), 'utf8'));
  const interior = addIconInterior({THREE, scene, house, data, cutRoof: (geom, matrix) => cutRoofGeometry(THREE, geom, own, matrix)});
  scene.add(...meshes(models[0], true));
  camera.position.set(...interior.localToWorld([2.20, 7.22, data.levels.upper + 1.7]));
  camera.up.set(0, 0, 1);
  camera.lookAt(new THREE.Vector3(...own.find(o => o.id === 'icon-rooflight-1.3-1').center));
  assert(controls.toggleAt({x: 0, y: 0}, camera), 'The bedroom preview can operate the first screen through the finished lining');
  advance();
  assert.equal(getScreen(own.find(o => o.id === 'icon-rooflight-1.3-1')).userData.extension, 1);
});
