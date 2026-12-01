import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const read = file => readFile(new URL(file, import.meta.url), 'utf8');
const load = source => import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
const html = await read('../trzy-domy-3d/index.html');
const imports = JSON.parse(html.split('<script type="importmap">')[1].split('</script>')[0]).imports;
const THREE = await load(Buffer.from(imports.three.split(',')[1], 'base64').toString('utf8')
  .replaceAll("'three/core'", "'" + imports['three/core'] + "'"));
const moduleSource = await read('../src/model/icon-garage.js');
const { addIconGarage,configureIconV60Textures } = await load(moduleSource);
const silverAtlas=new THREE.Texture(),blueAtlas=new THREE.Texture();
configureIconV60Textures(THREE,silverAtlas,blueAtlas);
const { createWalkCollision, createWalkMotion, mergeInteriorNavigation } = await load(await read('../src/model/walk.js'));
const { addIconInterior } = await load(await read('../src/model/interior.js'));
const data = JSON.parse(await read('../trzy-domy-3d/interior-data.json'));
const marker = 'const [source,garden,house,neighbors]=';
const [source, garden, house, neighbors] = JSON.parse(html.slice(html.indexOf(marker) + marker.length, html.indexOf(';\nconst landscaping=')));
const fittings = [], obstacles = [];
const { group, navigation, garageDoor } = addIconInterior({
  THREE, scene: new THREE.Scene(), house, data, siteGate:garden.lines.find(line=>line.kind==='drive_gate'), fitGarage(context) {
    const count = context.group.children.length, initial = context.navigation.obstacles.length;
    addIconGarage(context);
    fittings.push(...context.group.children.slice(count));
    obstacles.push(...context.navigation.obstacles.slice(initial));
  },
});

test('fixed garage fittings leave two complete adjacent 2.50 × 5.00 m bays aligned with the door', () => {
  const { parkingBays } = data.garageFitout;
  assert.equal(parkingBays.length, 2);
  const door = data.facades.find(f => f.id === 'facade-garage').openings[0];
  assert.equal(parkingBays[0][0], door.start);
  assert.equal(parkingBays[0][2], parkingBays[1][0]);
  assert.equal(parkingBays[1][2], door.end);
  const local = group.matrix.clone().invert();
  const near = (a,b) => Math.abs(a-b) < 1e-5;
  const fitBoxes = fittings.filter(o => !o.isLight && o.userData.kind !== 'garage-vehicle').map(o => new THREE.Box3().setFromObject(o.clone(), true));
  for (const [x, y, right, back] of parkingBays) {
    assert(near(right-x, 2.5) && near(back-y, 5));
    const use = new THREE.Box3(new THREE.Vector3(x, .06, .03), new THREE.Vector3(right, back, 2.08));
    for (const box of fitBoxes) assert(!use.intersectsBox(box), 'Installed fitting projects into the parking or approach volume');
    for (const obs of obstacles) {
      const bounds = new THREE.Box3().setFromPoints(obs.ring.flatMap(([wx,wy]) => [obs.minZ,obs.maxZ].map(z => new THREE.Vector3(wx,wy,z).applyMatrix4(local))));
      assert(!use.intersectsBox(bounds), obs.id + ' collision overlaps a bay');
    }
  }
  assert(navigation.obstacles.some(o => o.id === 'garage-workbench'));
  assert.equal(group.children.filter(o => o.isGroup && ['garage-tourer','garage-hybrid'].includes(o.name)).length, 2);
  assert(html.includes(moduleSource.replaceAll('export ', '')) && html.includes('fitGarage:addIconGarage'));
});


const near=(a,b,tolerance=.0001)=>assert(Math.abs(a-b)<tolerance,`${a} vs ${b}`);

test('three full-size Volvo V60 MY2027 estates retain their measured envelopes and visible model features',()=>{
  const models=group.children.filter(o=>o.userData.kind==='garage-vehicle');
  assert.deepEqual(models.map(car=>car.name),['garage-volvo-v60','garage-right-volvo-v60','driveway-volvo-v60']);
  assert.equal(new Set(models.map(car=>car.userData.paintHex)).size,2);
  for(const model of models){
    const car=model.clone();car.position.set(0,0,0);car.rotation.z=0;car.updateMatrixWorld(true);
    const bounds=new THREE.Box3().setFromObject(car,true),size=bounds.getSize(new THREE.Vector3());
    near(size.x,2.040);near(size.y,4.778);near(size.z,1.427);near(bounds.min.z,0);
    const body=car.getObjectByName('v60-body');
    const sides=new THREE.Box3();
    ['body','passenger-side','passenger-wing','passenger-nose'].forEach(name=>
      sides.expandByObject(car.getObjectByName('v60-'+name),true));
    near(sides.getSize(new THREE.Vector3()).x,1.85);
    assert.equal(body.material.map,model.userData.location==='garaż'?silverAtlas:blueAtlas);
    const wheels=car.children.filter(o=>o.name==='v60-tyre');
    assert.equal(wheels.length,4);
    const axles=[...new Set(wheels.map(o=>o.position.y))];
    near(axles[1]-axles[0],2.872);
    for(const name of ['grille','bonnet','windscreen','estate-roof','tailgate-glass','tailgate','diamond-cut-wheel']){
      const part=car.getObjectByName('v60-'+name);
      assert.equal(part.material.map,body.material.map,name+' has the calibrated finish');
      const uv=part.geometry.attributes.uv;
      assert.equal(uv.count,part.geometry.attributes.position.count);
      assert(uv.array.every(v=>Number.isFinite(v)&&v>=0&&v<=1),name);
    }
    assert.equal(car.children.filter(o=>o.name==='v60-wheelhouse').length,4);
    assert.equal(car.children.filter(o=>o.name==='v60-diamond-cut-wheel').length,4);
    assert.equal(car.children.filter(o=>o.name==='v60-roof-rail').length,2);
    assert(model.matrixWorld.determinant()>0,'Reflection of the house plan preserves the Volvo badge and left-hand charging flap');
  }
});

const localBounds=object=>new THREE.Box3().setFromObject(object.clone(),true);

test('the worktop, cabinet fronts and tool panel face into the garage from the left as seen from the road',()=>{
  const garage=data.rooms.find(room=>room.id==='0.1');
  const workbench=group.getObjectByName('garage-workbench-group').clone();
  const bounds=name=>new THREE.Box3().setFromObject(workbench.getObjectByName('garage-workbench-'+name),true);
  workbench.updateMatrixWorld(true);
  const top=bounds('beech-top'),panel=bounds('tool-panel');
  near(top.max.x,garage.box[2]);
  near(top.max.y-top.min.y,1.78);near(top.max.x-top.min.x,.37);
  near(top.max.z,.87);
  for(const name of ['carcass','upper-case-0','upper-case-1'])near(bounds(name).max.x,top.max.x);
  assert(bounds('drawer-pull-0').max.x<panel.min.x);
  assert(bounds('upper-grip-0').max.x<bounds('upper-door-0').min.x+.0001);
  assert(top.containsBox(new THREE.Box3(new THREE.Vector3(panel.min.x,panel.min.y,top.min.z),
    new THREE.Vector3(panel.max.x,panel.max.y,top.max.z))));
  const world=(x,y)=>new THREE.Vector3(x,y,0).applyMatrix4(group.matrix);
  const [outside,inside]=[world(3.56,-1),world(3.56,3.8)];
  const forward=inside.clone().sub(outside).normalize(),left=new THREE.Vector3(-forward.y,forward.x,0);
  const lateral=world(top.min.x,3.8).sub(inside);
  near(lateral.dot(left),2.52);near(lateral.dot(forward),0);
  const wall=data.walls.find(w=>w.id==='garage-hall');
  near(wall.a[1]+wall.doors[0][0]-top.max.y,.21);
  near(wall.doors[0][1]-wall.doors[0][0],1);
});

test('both parked Volvos clear the door, workbench and each other with their mirrors unfolded',()=>{
  const {parkingBays}=data.garageFitout;
  const cars=group.children.filter(o=>o.userData.location==='garaż');
  assert.equal(cars.length,2);
  const envelopes=cars.map(localBounds).sort((a,b)=>a.min.x-b.min.x);
  const bottomSection=group.getObjectByName('garage-door-section-0').clone();
  bottomSection.updateMatrixWorld(true);
  const doorSkin=new THREE.Box3().setFromObject(bottomSection.getObjectByName('garage-door-insulated-panel'),true);
  const workbench=localBounds(group.getObjectByName('garage-workbench-group'));
  for(const [i,car] of envelopes.entries()){
    const [left,front,right,rear]=parkingBays[i];
    near(car.min.x-left,.230);
    near(right-car.max.x,.230);
    near(car.min.y-front,.111);
    near(rear-car.max.y,.111);
    near(car.min.z,.008);
    near(car.min.y-doorSkin.max.y,.089);
    for(const part of bottomSection.children){
      const box=new THREE.Box3().setFromObject(part,true);
      if(box.max.x>=car.min.x&&box.min.x<=car.max.x)assert(car.min.y-box.max.y>.07,part.name);
    }
    assert(!workbench.intersectsBox(car));
  }
  near(envelopes[1].min.x-envelopes[0].max.x,.460);
  const besideBench=cars[1].clone();besideBench.updateMatrixWorld(true);
  const parts=besideBench.children.filter(o=>!o.name.includes('mirror'));
  const body=parts.reduce((box,o)=>box.expandByObject(o,true),new THREE.Box3());
  near(workbench.min.x-body.max.x,.345);
  const mirror=besideBench.children.filter(o=>o.name.includes('mirror'))
    .reduce((box,o)=>box.expandByObject(o,true),new THREE.Box3());
  assert(workbench.min.y-mirror.max.y>.26);
});

test('the third Volvo stands on the driveway clear of both closed gates',()=>{
  const outdoor=group.getObjectByName('driveway-volvo-v60');
  const exterior=localBounds(outdoor);near(exterior.min.z,.045);
  const toLocal=group.matrix.clone().invert();
  const plot=source.variants.find(v=>v.id==='aktualny');
  const ring=plot.driveway.coordinates[0].map(([x,y])=>new THREE.Vector3(x,y,0).applyMatrix4(toLocal));
  function inside(p){
    let inside=false;
    for(let i=1;i<ring.length;i++){
      const a=ring[i-1],b=ring[i];
      if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)inside=!inside;
    }
    return inside;
  }
  assert.equal(outdoor.userData.headingDeg,0);
  for(const tyre of outdoor.children.filter(o=>o.name==='v60-tyre')){
    const footprint={x:outdoor.position.x+outdoor.scale.x*tyre.position.x,y:outdoor.position.y+tyre.position.y};
    assert(inside(footprint),'Tyre contact patch on the driveway');
    assert(inside({x:footprint.x-.095,y:footprint.y})&&inside({x:footprint.x+.095,y:footprint.y}));
  }
  assert(exterior.min.x>data.garageFitout.parkingBays[0][0]&&exterior.max.x<data.garageFitout.parkingBays[1][2]);
  const gateFace=localBounds(group.getObjectByName('drive-gate-sliding-leaf')).max.y;
  const doorFace=localBounds(group.getObjectByName('garage-door-section-0')).min.y;
  near(doorFace-gateFace,5.729);
  near(exterior.min.y-gateFace,.4755);
  near(doorFace-exterior.max.y,.4755);
  assert.equal(neighbors.cars.filter(c=>c.location==='driveway-193').length,0,'No generic car overlaps the custom V60');
});

test('walk across all three car bodies and mirrors with the cabinet and garage door still solid', () => {
  const world=(x,y)=>new THREE.Vector3(x,y,0).applyMatrix4(group.matrix).toArray();
  function route(from,to,solid=[]){
    const a=world(...from),b=world(...to),walk=createWalkMotion(createWalkCollision(solid),navigation);
    walk.reset(a);const dx=b[0]-a[0],dy=b[1]-a[1];
    const [x,y]=walk.move(1,0,Math.hypot(dx,dy)/2.2,Math.atan2(dx,dy));
    return Math.hypot(x-b[0],y-b[1]);
  }
  const cars=group.children.filter(o=>o.userData.kind==='garage-vehicle');
  for(const car of cars){
    const mirror=car.getObjectByName('v60-mirror');
    for(const y of [car.position.y,car.position.y+mirror.position.y])
      assert(route([1.37,y],[5.78,y])<.001,car.name+' stays walk-through');
  }
  assert(route([5.44,3.75],[6.25,3.75])>.40,'Workbench front blocks a walker');
  assert(route([3.60,5.40],[3.60,6.20])<.001,'Former workbench position is clear');
  const parked=cars.filter(car=>car.userData.location==='garaż').map(car=>{
    const {min,max}=localBounds(car);
    return {ring:[[min.x,min.y],[max.x,min.y],[max.x,max.y],[min.x,max.y]].map(p=>world(...p))};
  });
  const vestibuleRoute=[[3.60,6.14],[6.14,6.14],[6.14,5.39],[6.89,5.39]];
  for(let i=1;i<vestibuleRoute.length;i++)assert(route(vestibuleRoute[i-1],vestibuleRoute[i],parked)<.001,
    'Reach the vestibule from the rear aisle even with parked car envelopes treated as solid');
  assert(route([4.81,.82],[4.81,-.40])>.50);
});

test('all six 60 mm garage panels close against the mineral floor, each other and the fixed seals',()=>{
  const facade=data.facades.find(f=>f.id==='facade-garage'),opening=facade.openings[0];
  const sections=group.children.filter(o=>o.name.startsWith('garage-door-section-')).map(o=>o.clone());
  const bounds=o=>new THREE.Box3().setFromObject(o,true);
  const closed=sections.map(section=>{
    section.updateMatrixWorld(true);
    const skin=bounds(section.getObjectByName('garage-door-insulated-panel'));
    near(skin.max.y-skin.min.y,.060);
    assert(skin.min.x<opening.start&&skin.max.x>opening.end);
    return skin;
  });
  const floor=localBounds(group.getObjectByName('finish-0.1'));
  const sole=bounds(sections[0].getObjectByName('garage-door-bottom-seal'));
  near(sole.min.z,floor.max.z);near(sole.max.z,closed[0].min.z);
  const head=localBounds(group.getObjectByName('garage-door-header-seal'));
  near(head.min.z-floor.max.z,2.350);
  near(closed.at(-1).max.z,head.max.z);
  assert.equal(sections.filter(section=>section.getObjectByName('garage-door-bottom-seal')).length,1);
  for(let i=1;i<sections.length;i++){
    const gasket=bounds(sections[i].getObjectByName('garage-door-joint-seal'));
    near(gasket.min.z,closed[i-1].max.z);near(gasket.max.z,closed[i].min.z);
    const plates=sections[i].children.filter(o=>o.name==='garage-door-hinge-plate');
    for(const plate of plates)near(bounds(plate).min.y,closed[i].max.y);
    const axle=bounds(sections[i].getObjectByName('garage-door-hinge-barrel')).getCenter(new THREE.Vector3());
    for(const roller of sections[i].children.filter(o=>o.name==='garage-door-roller'&&o.position.z<0)){
      const center=bounds(roller).getCenter(new THREE.Vector3());near(center.y,axle.y);near(center.z,axle.z);
    }
  }
  const seals=group.children.filter(o=>/^garage-door-(jamb|header)-seal$/.test(o.name));
  assert.equal(seals.length,3);
  for(const seal of seals){
    const box=localBounds(seal);
    near(box.min.y,facade.thickness);
    near(box.max.y-closed[0].min.y,.001);
    if(seal.name.includes('jamb')){
      near(box.min.z,floor.max.z);near(box.max.z,head.min.z);
      assert([opening.start,opening.end].some(x=>box.min.x<=x&&box.max.x>=x));
    }else{
      assert(box.min.x<=opening.start&&box.max.x>=opening.end);
    }
  }
});

test('UniTherm Sj has a front-mounted torsion shaft, paired guides and a 3500 mm MOTO rail',()=>{
  assert.deepEqual([garageDoor.model,garageDoor.guide,garageDoor.operator],['WIŚNIOWSKI UniTherm','Sj','MOTO io']);
  const facade=data.facades.find(f=>f.id==='facade-garage'),[opening]=facade.openings;
  const jambs=group.children.filter(o=>o.name==='garage-door-jamb-seal').map(localBounds).sort((a,b)=>a.min.x-b.min.x);
  near(opening.end-opening.start,5);near(jambs[1].min.x-jambs[0].max.x,4.96);
  const shaft=localBounds(group.getObjectByName('garage-door-torsion-shaft'));
  assert(shaft.min.x<opening.start&&shaft.max.x>opening.end);
  assert(shaft.min.z>opening.top&&shaft.min.y>=facade.thickness&&shaft.max.y<facade.thickness+.12);
  for(const name of ['torsion-spring','cable-drum','sj-reinforcement'])assert.equal(group.children.filter(o=>o.name==='garage-door-'+name).length,2);
  const rail=localBounds(group.getObjectByName('garage-door-moto-rail')),head=localBounds(group.getObjectByName('garage-door-moto-head'));
  near(rail.max.y-rail.min.y,3.50);near(rail.min.y,facade.thickness);
  near(rail.getCenter(new THREE.Vector3()).x,(opening.start+opening.end)/2);
  assert(head.min.y<rail.max.y&&head.max.y>rail.max.y&&head.max.z<=data.levels.groundCeiling);
});

function checkGarageDoorTravel(sections){
  const toLocal=group.matrix.clone().invert();
  const guides=[-1,1].map(side=>{
    const pos=group.getObjectByName('garage-door-guide-'+side).geometry.attributes.position;
    const points=[];
    for(let i=0;i<pos.count;i+=6){
      const center=new THREE.Vector3().fromBufferAttribute(pos,i+1)
        .lerp(new THREE.Vector3().fromBufferAttribute(pos,i+3),.5);
      points.push(center);
    }
    return points.slice(1).map((p,i)=>new THREE.Line3(points[i],p));
  });
  const fixed=group.children.filter(o=>o.name.startsWith('garage-linear-')||
    o.userData.location==='garaż'||['garage-door-moto-head','garage-door-moto-rail','garage-door-torsion-shaft','garage-door-torsion-spring',
    'garage-door-cable-drum','garage-door-sj-reinforcement','garage-workbench-group'].includes(o.name)).map(o=>[o.name,localBounds(o)]);
  const arm=group.getObjectByName('garage-door-moto-arm').clone(),trolley=group.getObjectByName('garage-door-moto-carriage');
  const top=sections.at(-1).clone();
  top.updateMatrix();
  const tipZ=Math.max(...top.children.filter(o=>o.name==='garage-door-roller').map(o=>o.position.z));
  const axle=new THREE.Vector3(0,0,tipZ).applyMatrix4(top.matrix);
  const armBottom=new THREE.Vector3(0,0,-.265).applyQuaternion(arm.quaternion).add(arm.position);
  const armTop=new THREE.Vector3(0,0,.265).applyQuaternion(arm.quaternion).add(arm.position);
  near(armBottom.distanceTo(axle),0);near(armTop.y,trolley.position.y);
  for(const source of sections){
    const section=source.clone();section.updateMatrixWorld(true);
    const panel=section.getObjectByName('garage-door-insulated-panel'),skin=new THREE.Box3().setFromObject(panel,true);
    const obstacle=navigation.obstacles.find(o=>o.id===section.name);
    const barrier=new THREE.Box3().setFromPoints(obstacle.ring.flatMap(([x,y])=>[obstacle.minZ,obstacle.maxZ]
      .map(z=>new THREE.Vector3(x,y,z).applyMatrix4(toLocal)))).expandByScalar(.00001);
    assert(barrier.containsBox(skin),section.name+' walker barrier covers the full skin');
    assert(skin.max.z<data.levels.groundCeiling);
    panel.geometry.computeBoundingBox();
    const panelSpace=panel.matrixWorld.clone().invert();
    for(const [name,box] of fixed){
      // The panel rotates around X. World and panel-local axes cover every separating axis in YZ.
      assert(!skin.intersectsBox(box)||!panel.geometry.boundingBox.intersectsBox(box.clone().applyMatrix4(panelSpace)),section.name+' overlaps '+name);
    }
    for(const wheel of section.children.filter(o=>o.name==='garage-door-roller')){
      const p=wheel.getWorldPosition(new THREE.Vector3()),sides=guides[Number(wheel.position.x>0)];
      assert(sides.some(line=>line.closestPointToPoint(p,true,new THREE.Vector3()).distanceTo(p)<.001),
        section.name+' wheel stays centered between the channel flanges');
    }
  }
}

test('the sectional door follows both curved rails and clears the entrance in the live merged walkthrough', () => {
  const world=(x,y,z=0)=>new THREE.Vector3(x,y,z).applyMatrix4(group.matrix);
  function cameraAt(eye,target){
    const camera=new THREE.PerspectiveCamera(55,1,.01,100);
    camera.up.set(0,0,1);camera.position.copy(world(...eye));camera.lookAt(world(...target));camera.updateMatrixWorld();
    return camera;
  }
  const merged=mergeInteriorNavigation([{parcel:'193',navigation}]);
  function route(x,start,end){
    const a=world(x,start),b=world(x,end),walk=createWalkMotion(createWalkCollision([]),merged);
    walk.reset(a.toArray());
    const dx=b.x-a.x,dy=b.y-a.y;
    const [px,py]=walk.move(1,0,Math.hypot(dx,dy)/2.2,Math.atan2(dx,dy));
    return Math.hypot(px-b.x,py-b.y);
  }
  function throughOpening(x=3.5,z=1.65){
    const a=world(x,-.80,z),b=world(x,1.18,z);
    const ray=new THREE.Raycaster(a,b.clone().sub(a).normalize(),0,a.distanceTo(b));
    group.updateWorldMatrix(true,true);
    return ray.intersectObject(group,true).filter(({object})=>object.visible&&object.isMesh);
  }
  const sections=group.children.filter(o=>o.name.startsWith('garage-door-section-'));
  assert.equal(sections.length,6);
  assert.equal(group.children.filter(o=>o.name==='garage-door-track-hanger').length,4);
  for(const section of sections)assert(Math.abs(section.rotation.x)<1e-7);
  assert(throughOpening().some(({object})=>object.name==='garage-door-insulated-panel'));
  assert(route(3.5,-.75,1.35)>.70);
  checkGarageDoorTravel(sections);
  const ndc=new THREE.Vector2();
  const outside=cameraAt([3.5,-2,1.55],[3.5,.575,1.20]);
  assert(garageDoor.toggleAt(ndc,outside));
  const start=performance.now();
  for(let elapsed=50;elapsed<=1250;elapsed+=50){
    garageDoor.update(start+elapsed);checkGarageDoorTravel(sections);
  }
  assert(sections.some(o=>o.rotation.x<-.02&&o.rotation.x>Math.PI/(-2)+.02));
  assert(sections.some(o=>o.rotation.x<Math.PI/(-2)+.001));
  assert(sections.some(o=>Math.abs(o.rotation.x)<.001));
  const inside=cameraAt([3.5,1.12,1.65],[3.5,.575,1.65]);
  assert(garageDoor.toggleAt(ndc,inside),'clicking a moving section inside reverses the motor');
  const before=garageDoor.openFraction;
  garageDoor.update(performance.now()+275);
  assert(garageDoor.openFraction<before);
  assert(garageDoor.toggleAt(ndc,outside));
  const reopen=performance.now();
  for(let elapsed=50;elapsed<3800;elapsed+=50){
    garageDoor.update(reopen+elapsed);checkGarageDoorTravel(sections);
  }
  garageDoor.update(reopen+5000);
  assert.equal(garageDoor.openFraction,1);
  checkGarageDoorTravel(sections);
  for(const section of sections){
    assert(Math.abs(section.rotation.x+Math.PI/2)<1e-6);
    assert(section.position.y>.65&&section.position.z>2.5&&section.position.z<data.levels.groundCeiling-.04);
  }
  assert.deepEqual(throughOpening().map(({object})=>object.name),[],'No stationary facade or leaf remains across the open portal');
  const floor=localBounds(group.getObjectByName('garage-threshold')).max.z;
  for(const x of [1.0805,3.56,6.0395])assert.equal(throughOpening(x,floor+2.3495).length,0);
  assert(throughOpening(3.56,floor+2.3505).some(({object})=>object.name==='facade-garage'));
  for(const x of [1.0795,6.0405])assert(throughOpening(x,1.65).some(({object})=>object.name==='garage-door-jamb-seal'));
  for(const x of [1.54,3.5,5.59]){
    assert(route(x,-.8,1.4)<.001);
    assert(route(x,1.4,-.8)<.001);
  }
  const openUnderside=cameraAt([3.5,.96,1.60],[3.5,1.35,2.65]);
  assert(garageDoor.toggleAt(ndc,openUnderside),'clicking a section overhead closes it');
  garageDoor.update(performance.now()+5000);
  assert.equal(garageDoor.openFraction,0);
  const outsideSwitch=cameraAt([.89,-1.5,1.17],[.89,-.03,1.17]);
  assert(garageDoor.toggleAt(ndc,outsideSwitch));
  garageDoor.update(performance.now()+5000);
  assert(garageDoor.toggleAt(ndc,outsideSwitch),'the exterior switch remains reachable when open');
  const walker=cameraAt([3.5,.58,1.70],[3.5,1.5,1.70]);
  garageDoor.update(performance.now()+5000,walker);
  garageDoor.update(performance.now()+9000,walker);
  assert.equal(garageDoor.openFraction,1,'a pedestrian in the closing path reopens the door');
  assert(garageDoor.toggleAt(ndc,outsideSwitch));
  const upstairs=cameraAt([3.5,.58,data.levels.upper+1.70],[3.5,1.5,data.levels.upper+1.70]);
  garageDoor.update(performance.now()+5000,upstairs);
  assert.equal(garageDoor.openFraction,0,'a walker upstairs does not trip the ground-floor sensor');
  assert(route(3.5,-.75,1.35)>.70);
});

test('the full garage threshold has a mineral finish up to the driveway', () => {
  const facade=data.facades.find(f=>f.id==='facade-garage'),door=facade.openings[0];
  const oak=group.getObjectByName('ground-floor'),tile=group.getObjectByName('finish-0.1');
  const sill=group.getObjectByName('garage-threshold');
  const down=new THREE.Vector3(0,0,-1);
  group.updateMatrixWorld(true);
  assert.equal(sill.material,tile.material);
  for(const x of [door.start+.01,(door.start+door.end)/2,door.end-.01]){
    for(const y of [.001,facade.thickness/2,facade.thickness-.001,facade.thickness+.001]){
      const origin=new THREE.Vector3(x,y,.15).applyMatrix4(group.matrix);
      const ray=new THREE.Raycaster(origin,down,0,.25);
      const first=ray.intersectObjects([oak,sill,tile],false)[0];
      assert.equal(first?.object,y<facade.thickness?sill:tile);
      assert(Math.abs(first.distance-.142)<1e-5);
      if(y<facade.thickness)assert.equal(ray.intersectObject(oak).length,0);
    }
  }
  assert.equal(group.getObjectByName('facade-garage-opening-0-frame-0'),undefined);
});
