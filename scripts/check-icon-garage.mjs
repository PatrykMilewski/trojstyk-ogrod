import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import {binShelterSite} from '../src/model/bin-shelter-site.js';
import {createIconGraniteCurbs} from '../src/model/granite-curbs.js';

const read = file => readFile(new URL(file, import.meta.url), 'utf8');
const load = source => import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
const html = await read('../trzy-domy-3d/standalone.html');
const imports = JSON.parse(html.split('<script type="importmap">')[1].split('</script>')[0]).imports;
const THREE = await load(Buffer.from(imports.three.split(',')[1], 'base64').toString('utf8')
  .replaceAll("'three/core'", "'" + imports['three/core'] + "'"));
const moduleSource = await read('../src/model/icon-garage.js');
const { addIconGarage,configureIconRav4Texture } = await load(moduleSource);
const rav4Atlas=new THREE.Texture();
configureIconRav4Texture(THREE,rav4Atlas);
const { createWalkCollision, createWalkMotion, mergeInteriorNavigation } = await load(await read('../src/model/walk.js'));
const { addIconInterior } = await load(await read('../src/model/interior.js'));
const data = JSON.parse(await read('../trzy-domy-3d/interior-data.json'));
const bikeIds=new Set(data.garageFitout.bikes.map(bike=>bike.id));
const marker = 'const [source,garden,house,neighbors]=';
const [source, garden, house, neighbors] = JSON.parse(html.slice(html.indexOf(marker) + marker.length, html.indexOf(';\nconst landscaping=')));
const fittings = [], obstacles = [];
const { group, navigation, garageDoor, carDoors, driveGate } = addIconInterior({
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
  const fitBoxes = fittings.filter(o => !o.isLight && o.userData.kind !== 'garage-vehicle' && o.name !== 'ev-connection').map(o => new THREE.Box3().setFromObject(o.clone(), true));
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
  assert.equal(group.children.filter(o => o.isGroup && bikeIds.has(o.name)).length, 2);
  assert(html.includes(moduleSource.replaceAll('export ', '')) && html.includes('fitGarage:addIconGarage'));
});


const near=(a,b,tolerance=.0001)=>assert(Math.abs(a-b)<tolerance,`${a} vs ${b}`);

const vehicleIds=['garage-rav4','garage-right-rav4','driveway-rav4'];
const partsNamed=(car,suffix)=>car.getObjectsByProperty('name','rav4-'+suffix);
const meshBounds=part=>new THREE.Box3().setFromObject(part,true);

test('three full-size RAV4 VI MY26 SUVs have the catalog envelope, axles and 235/50 R20 tyres',()=>{
  const models=group.children.filter(o=>o.userData.kind==='garage-vehicle');
  assert.deepEqual(models.map(car=>car.name),vehicleIds);
  assert.deepEqual(models.map(car=>car.userData.location),['garaż','garaż','podjazd']);
  for(const model of models){
    assert.equal(model.userData.bodyStyle,'SUV');
    assert.match(model.userData.model,/Toyota RAV4 VI.*MY2026/);
    assert.equal(model.userData.mirrorWidth,2.110);
    const car=model.clone();
    car.position.set(0,0,0);car.rotation.z=0;car.updateMatrixWorld(true);
    const bounds=meshBounds(car);
    const size=bounds.getSize(new THREE.Vector3());
    near(size.x,2.110);near(size.y,4.600);near(size.z,1.685);near(bounds.min.z,0);
    const body=car.getObjectsByProperty('isMesh',true).filter(part=>!part.name.includes('mirror'))
      .reduce((box,part)=>box.expandByObject(part,true),new THREE.Box3());
    near(body.min.x,-1.855/2);near(body.max.x,1.855/2);
    const mirrors=partsNamed(car,'mirror').map(meshBounds).sort((a,b)=>a.min.x-b.min.x);
    assert.equal(mirrors.length,2);
    near(mirrors[0].min.x,bounds.min.x);near(mirrors[1].max.x,bounds.max.x);
    const wheels=partsNamed(car,'tyre').map(meshBounds);
    assert.equal(wheels.length,4);
    for(const wheel of wheels){
      const diam=wheel.getSize(new THREE.Vector3());
      near(diam.x,.235,.002);near(diam.y,.743,.002);near(diam.z,.743,.002);
      near(wheel.min.z,0);
    }
    const centers=wheels.map(wheel=>wheel.getCenter(new THREE.Vector3())).sort((a,b)=>a.y-b.y);
    const [front,frontPair,rear,rearPair]=centers;
    near(frontPair.y,front.y);near(rearPair.y,rear.y);
    assert(front.x*frontPair.x<0&&rear.x*rearPair.x<0);
    near(rear.y-front.y,2.690);
    near(front.y-bounds.min.y,.920);near(bounds.max.y-rear.y,.990);
    const skin=partsNamed(car,'body').map(meshBounds);
    assert.equal(skin.length,2);
    for(const panel of skin)assert(panel.min.z>.16,'Raised SUV sill');
    assert(model.matrixWorld.determinant()>0,'The mirrored house preserves vehicle handedness');
  }
});

test('open alloy wheels reveal the brake rotor between their paired spokes',()=>{
  const car=group.getObjectByName('garage-rav4').clone();
  car.position.set(0,0,0);car.rotation.z=0;car.updateMatrixWorld(true);
  for(const wheel of partsNamed(car,'tyre')){
    const center=meshBounds(wheel).getCenter(new THREE.Vector3()),side=Math.sign(center.x);
    for(const [angle,name] of [[.065,'rav4-alloy'],[Math.PI/10,'rav4-brake-rotor']]){
      const ray=new THREE.Raycaster(
        new THREE.Vector3(2*side,center.y+.15*Math.cos(angle),center.z+.15*Math.sin(angle)),
        new THREE.Vector3(-side,0,0)
      );
      assert.equal(ray.intersectObject(car,true)[0]?.object.name,name);
    }
  }
});

test('the standalone scene installs the bundled RAV4 photograph atlas',async()=>{
  const image=await readFile(new URL('../src/model/surface-scans/toyota_rav4_2026.webp',import.meta.url));
  assert.equal(image.toString('ascii',8,12),'WEBP');
  assert(html.includes('data:image/webp;base64,'+image.toString('base64')));
  assert.match(html,/configureIconRav4Texture\(THREE,\s*rav4Atlas\)/);
});

test('each RAV4 has a steel-blue panels, open alloy wheels, shaped glass, rear spoiler and wheel arches',()=>{
  for(const id of vehicleIds){
    const car=group.getObjectByName(id);
    assert.equal(car.userData.paintHex,'#445e72');
    for(const [name,count] of [['body',2],['grille',1],['tailgate',1],['windscreen',1],['rear-glass',1]]){
      const parts=partsNamed(car,name);
      assert.equal(parts.length,count,name);
      for(const part of parts){
        assert.equal(part.material.map,rav4Atlas,name+' samples the Toyota atlas');
        const uv=part.geometry.getAttribute('uv');
        assert.equal(uv.count,part.geometry.getAttribute('position').count);
        assert(uv.array.every(v=>Number.isFinite(v)&&v>=0&&v<=1),name);
        const area=new THREE.Box2();
        for(let i=0;i<uv.count;i++)area.expandByPoint(new THREE.Vector2(uv.getX(i),uv.getY(i)));
        const span=area.getSize(new THREE.Vector2());
        assert(span.x*4096>=8&&span.y*3072>=8,name+' covers multiple source pixels in both directions');
      }
    }
    for(const [name,count] of [['bonnet',1],['alloy',4],['brake-rotor',4],['roof',1],['roof-rail',2],['wheel-arch',4],['spoiler',1]]){
      assert.equal(partsNamed(car,name).length,count,name);
    }
    const roof=partsNamed(car,'roof')[0].material;
    const body=partsNamed(car,'body')[0].material;
    assert(roof.isMeshStandardMaterial&&body.isMeshStandardMaterial);
    assert(Math.max(roof.color.r,roof.color.g,roof.color.b)<.08,'Dark two-tone roof');
    assert(roof.roughness<.5&&body.roughness<.55,'Glossy exterior finish');
  }
});

const garageDoors=['garage-utility','garage-entry'];
const localBounds=object=>new THREE.Box3().setFromObject(object.clone(),true);

test('the corner bench fits against the solid pantry wall, leaving only upper cabinets beside the cars',()=>{
  const garage=data.rooms.find(room=>room.id==='0.1');
  const workbench=group.getObjectByName('garage-workbench-group').clone();
  const bounds=name=>new THREE.Box3().setFromObject(workbench.getObjectByName('garage-workbench-'+name),true);
  workbench.updateMatrixWorld(true);
  const top=bounds('beech-top'),panel=bounds('tool-panel');
  near(top.min.x,garage.box[0]);near(top.max.y,garage.box[3]);
  near(top.max.x-top.min.x,2.4);near(top.max.y-top.min.y,.45);
  near(top.max.z,.87);
  assert.equal(workbench.children.filter(o=>/^garage-workbench-drawer-\d+$/.test(o.name)).length,12);
  assert.equal(workbench.children.filter(o=>/^garage-workbench-locker-\d+$/.test(o.name)).length,4);
  near(bounds('carcass').max.y,top.max.y);
  assert(bounds('drawer-pull-0').max.y<panel.min.y);
  assert(panel.min.x>top.min.x&&panel.max.x<top.max.x&&panel.min.y>top.min.y&&panel.max.y<top.max.y);
  const side=group.getObjectByName('garage-side-cabinets-group'),upper=localBounds(side);
  near(upper.max.x,garage.box[2]);near(upper.min.y,1.124);near(upper.max.y,4.676);
  near(upper.min.z,1.82);near(upper.max.z,2.39);
  assert.equal(side.children.filter(o=>o.name.includes('upper-door-')).length,4);
  assert(!upper.intersectsBox(localBounds(group.getObjectByName('hall-flush-garage-entry'))));
});

test('both parked RAV4s clear the door, workbench and each other with their mirrors unfolded',()=>{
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
    near(car.min.x-left,.195);
    near(right-car.max.x,.195);
    near(car.min.y-front,.200);
    near(rear-car.max.y,.200);
    near(car.min.z,.008);
    near(car.min.y-doorSkin.max.y,.178);
    for(const part of bottomSection.children){
      const box=new THREE.Box3().setFromObject(part,true);
      if(box.max.x>=car.min.x&&box.min.x<=car.max.x)assert(car.min.y-box.max.y>.16,part.name);
    }
    assert(!workbench.intersectsBox(car));
  }
  near(envelopes[1].min.x-envelopes[0].max.x,.390);
  near(workbench.min.y-envelopes[0].max.y,.69);
  near(data.rooms.find(r=>r.id==='0.1').box[2]-envelopes[1].max.x,.585);
});

test('both bicycles hang above the doors and clear the garage guides and workshop',()=>{
  const models=[...bikeIds].map(id=>group.getObjectByName(id));
  const [first,second]=models.map(localBounds);
  assert(second.min.y-first.max.y>.1);
  const track=localBounds(group.getObjectByName('garage-door-guide--1'));
  const storage=localBounds(group.getObjectByName('garage-overhead-storage'));
  for(const bike of models){
    const bounds=localBounds(bike);
    near(bounds.min.z,1.63);
    assert(data.levels.groundCeiling-bounds.max.z>.10);
    assert(!bounds.intersectsBox(storage));
    for(const part of componentBounds(bike)){
      assert(part.min.x>=.50,'bike inside wall '+part.min.x);
      assert(!part.intersectsBox(track));
    }
  }
});

test('both left doors sweep below the bicycles and clear their mounts and the plugged-in wallbox',()=>{
  const car=group.getObjectByName('garage-rav4').clone();
  const items=group.children.filter(o=>[...bikeIds].some(id=>o.name.startsWith(id))||o.name.startsWith('garage-wallbox')||o.name==='ev-connection');
  const obstacles=items.flatMap(componentBounds);
  for(const row of ['front','rear']){
    const door=car.getObjectByName('rav4-door-'+row+'-1');
    for(let i=0;i<=data.garageFitout.doorAnglesDeg[row];i++){
      door.rotation.z=-THREE.MathUtils.degToRad(i);
      car.updateMatrixWorld(true);
      for(const part of door.children){
        const bounds=meshBounds(part);
        assert(obstacles.every(b=>!bounds.intersectsBox(b)),part.name+' at '+i+' degrees');
      }
    }
  }
});

function clickCarDoor(door){
  const camera=new THREE.PerspectiveCamera(55,1,.01,10);
  const at=x=>door.localToWorld(new THREE.Vector3(x*door.userData.side,.32,.7));
  camera.up.set(0,0,1);camera.position.copy(at(.18));camera.lookAt(at(0));
  return carDoors.toggleAt({x:0,y:0},camera);
}

test('all twelve doors respond individually to clicks through the full cycle, including on the driveway',()=>{
  const cars=vehicleIds.map(id=>group.getObjectByName(id));
  const doors=cars.flatMap(car=>car.children.filter(o=>o.userData.kind==='vehicle-door'));
  assert.equal(doors.length,12);
  for(const door of doors){
    const {row,side}=door.userData;
    assert.equal(partsNamed(door,'door-handle').length,1);
    assert.equal(partsNamed(door,'mirror').length,row==='front'?1:0);
    assert(door.children.every(p=>p.userData.dynamic));
    for(const step of [1,2,3,0]){
      assert(clickCarDoor(door),door.name);
      assert.equal(door.userData.step,step);
      assert(carDoors.update(performance.now()+500));
      near(door.rotation.z,-side*THREE.MathUtils.degToRad(61)*step/3);
      assert(doors.every(d=>d===door||d.rotation.z===0));
      assert(!carDoors.update(performance.now()+600));
    }
  }
});

function clickHatch(hatch,inside=false){
  const camera=new THREE.PerspectiveCamera(55,1,.01,10);
  const at=y=>hatch.localToWorld(new THREE.Vector3(.11,y,-.68));
  camera.up.set(1,0,0);camera.position.copy(at(inside?-.04:.49));camera.lookAt(at(.3));
  return carDoors.toggleAt({x:0,y:0},camera);
}

test('each RAV4 opens its hatch independently and closes from the inside without moving its bumper',()=>{
  const cars=vehicleIds.map(id=>group.getObjectByName(id));
  const hatches=cars.map(car=>car.getObjectByName('rav4-hatch'));
  for(const [index,hatch] of hatches.entries()){
    const car=cars[index],bumper=car.getObjectByName('rav4-bumper');
    const before=meshBounds(bumper);
    for(const name of ['tailgate','rear-glass','spoiler','hatch-lining']){
      const part=hatch.getObjectByName('rav4-'+name);
      assert(part.userData.dynamic);
    }
    for(const step of [1,2,3,0]){
      assert(clickHatch(hatch,step===0),car.name+' step '+step);
      const now=performance.now();
      assert(carDoors.update(now+250));
      const target=THREE.MathUtils.degToRad(data.garageFitout.doorAnglesDeg.hatch)*step/3;
      assert(Math.abs(hatch.rotation.x-target)>.01);
      assert(carDoors.update(now+800));
      near(hatch.rotation.x,target);
      assert(before.equals(meshBounds(bumper)));
      assert(hatches.every(h=>h===hatch||h.rotation.x===0));
      assert(car.children.filter(o=>o.userData.kind==='vehicle-door').every(d=>d.rotation.z===0));
    }
  }
});

function checkHatchTravel(sections){
  const bench=localBounds(group.getObjectByName('garage-workbench-group'));
  const gate=localBounds(group.getObjectByName('drive-gate-sliding-leaf'));
  const panels=sections.map(localBounds);
  for(const id of vehicleIds){
    const car=group.getObjectByName(id).clone(),hatch=car.getObjectByName('rav4-hatch');
    let reach=0;
    for(let i=0;i<=100;i++){
      hatch.rotation.x=THREE.MathUtils.degToRad(data.garageFitout.doorAnglesDeg.hatch)*i/100;
      car.updateMatrixWorld(true);
      const b=meshBounds(hatch);
      assert(!bench.intersectsBox(b)&&!gate.intersectsBox(b));
      assert(panels.every(panel=>!panel.intersectsBox(b)));
      reach=Math.max(reach,b.max.y);
    }
    near(meshBounds(hatch).max.z-car.position.z,2.025,.002);
    near(meshBounds(hatch.getObjectByName('rav4-hatch-lining')).min.z-car.position.z,1.835,.002);
    if(id==='garage-rav4'){
      near(bench.min.y-reach,.16,.01);
      near(bench.min.y-meshBounds(hatch).max.y,.24,.01);
    }
  }
}

test('open hatches match Toyota Japan PHEV heights and clear the bench, garage door and driveway gate throughout travel',()=>{
  checkHatchTravel(group.children.filter(o=>o.name.startsWith('garage-door-section-')));
});

test('the connected lead hangs off the floor between the wallbox and the front wing ahead of the mirror',()=>{
  const car=group.getObjectByName('garage-rav4').clone();
  car.updateMatrixWorld(true);
  const inlet=meshBounds(car.getObjectByName('rav4-charge-flap')).getCenter(new THREE.Vector3());
  const connection=group.getObjectByName('ev-connection'),bounds=localBounds(connection);
  const cable=connection.getObjectByName('ev-charging-lead'),lead=cable.geometry.parameters.path;
  const coil=group.getObjectByName('garage-wallbox-coiled-ev-cable').clone();
  coil.updateMatrix();
  const tip=coil.geometry.parameters.path.getPoint(1).applyMatrix4(coil.matrix);
  near(tip.distanceTo(lead.getPoint(0)),0);
  assert(localBounds(connection.getObjectByName('garage-wallbox-type-2-handle')).containsPoint(lead.getPoint(1)));
  assert(localBounds(connection.getObjectByName('ev-inlet')).containsPoint(inlet));
  const mirror=partsNamed(car,'mirror').map(meshBounds).find(m=>m.min.x<car.position.x);
  assert(lead.getLength()<1.2&&bounds.min.z>.50);
  assert(localBounds(cable).max.y<mirror.min.y-.24&&bounds.max.y<mirror.min.y);
  for(const bike of data.garageFitout.bikes)assert(!bounds.intersectsBox(localBounds(group.getObjectByName(bike.id))));
  for(const id of garageDoors){
    const door=group.getObjectByName('hall-flush-'+id).clone();
    for(let i=0;i<=30;i++){
      door.rotation.z=door.userData.closedYaw+door.userData.swing*Math.PI*i/60;
      assert(!bounds.intersectsBox(localBounds(door)),id);
    }
  }
});

function componentBounds(model){
  const boxes=[],copy=model.clone();
  copy.updateMatrixWorld(true);
  copy.traverse(mesh=>{
    if(!mesh.isMesh)return;
    if(!mesh.isInstancedMesh)return boxes.push(new THREE.Box3().setFromObject(mesh,true));
    mesh.geometry.computeBoundingBox();
    for(let i=0;i<mesh.count;i++){
      const pose=new THREE.Matrix4();
      mesh.getMatrixAt(i,pose);
      boxes.push(mesh.geometry.boundingBox.clone().applyMatrix4(pose.premultiply(mesh.matrixWorld)));
    }
  });
  return boxes;
}

test('back-wall storage and five individually hung tools clear door sweeps, rear aisle and ceiling',()=>{
  const storage=group.getObjectByName('garage-overhead-storage'),cabinet=localBounds(storage);
  near(cabinet.min.z,2.19);near(cabinet.max.z,2.69);
  near(cabinet.max.x-cabinet.min.x,5.40);near(cabinet.max.y-cabinet.min.y,.32);
  assert.equal(storage.children.filter(o=>o.name.startsWith('garage-overhead-slider-')).length,12);
  const toolModels=data.garageFitout.gardenToolRack.tools.map(tool=>group.getObjectByName('garage-garden-'+tool.id));
  const tools=toolModels.map(localBounds),parts=toolModels.map(componentBounds);
  assert.equal(tools.length,5);
  const bench=localBounds(group.getObjectByName('garage-workbench-group'));
  for(const [i,tool] of tools.entries()){
    if(i>0)assert(parts[i].every(a=>parts[i-1].every(b=>a.max.z<b.min.z||b.max.z<a.min.z||a.min.x>b.max.x+.015)),
      toolModels[i].name+' lifts away from the wall without catching its neighbour');
    assert(cabinet.min.z-tool.max.z>.16);
    assert(tool.min.x>bench.max.x+.015&&tool.max.x<4.68);
    assert(tool.min.z>.30);
    assert(navigation.obstacles.some(o=>o.id===toolModels[i].name));
    for(const car of group.children.filter(o=>o.userData.location==='garaż')){
      assert(tool.min.y-localBounds(car).max.y>.79);
    }
  }
  for(const [name,part] of [['cordless-trimmer','line-spool'],['spade','pointed-spade-blade'],['scoop-shovel','cupped-square-scoop']]){
    assert(group.getObjectByName('garage-garden-'+name).getObjectByName(part));
  }
  for(const name of garageDoors){
    const door=group.getObjectByName('hall-flush-'+name).clone();
    for(let i=0;i<=90;i++){
      door.rotation.z=door.userData.closedYaw+door.userData.swing*Math.PI*i/180;
      const frame=localBounds(door);
      assert(!cabinet.intersectsBox(frame)&&tools.every(tool=>!tool.intersectsBox(frame)),name);
    }
  }
});

test('the third RAV4 stands on the driveway clear of both closed gates',()=>{
  const outdoor=group.getObjectByName('driveway-rav4');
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
  const car=outdoor.clone();car.updateMatrixWorld(true);
  const grille=new THREE.Box3().setFromObject(car.getObjectByName('rav4-grille'),true);
  const tailgate=new THREE.Box3().setFromObject(car.getObjectByName('rav4-tailgate'),true);
  assert(grille.max.y>exterior.max.y-.15,'The grille faces the garage');
  assert(tailgate.min.y<exterior.min.y+.15,'The tailgate faces the road');
  const tyres=partsNamed(car,'tyre').map(meshBounds);
  assert.equal(tyres.length,4);
  for(const tyre of tyres){
    const footprint=tyre.getCenter(new THREE.Vector3());
    assert(inside(footprint),'Tyre contact patch on the driveway');
    assert(inside({x:tyre.min.x,y:footprint.y})&&inside({x:tyre.max.x,y:footprint.y}));
  }
  const [left,,right]=data.garageFitout.parkingBays[1];
  near(exterior.min.x-left,.195);near(right-exterior.max.x,.195);
  const gateFace=localBounds(group.getObjectByName('drive-gate-sliding-leaf')).max.y;
  const doorFace=localBounds(group.getObjectByName('garage-door-section-0')).min.y;
  near(doorFace-gateFace,5.729);
  near(exterior.min.y-gateFace,.929);
  near(doorFace-exterior.max.y,.200);
  assert.equal(neighbors.cars.filter(c=>c.location==='driveway-193').length,0,'No generic car overlaps the custom RAV4');
});

test('driveway mirrors leave a clear strip of flat paving up to each granite curb',()=>{
  const plot=source.variants.find(v=>v.id==='aktualny');
  const gate=garden.lines.find(line=>line.kind==='drive_gate');
  const streetWalk=[...garden.polygons,...neighbors.gardenAdditions.polygons].find(p=>p.id==='street-walk-193');
  const curbs=createIconGraniteCurbs(THREE,plot,gate,streetWalk,binShelterSite(streetWalk).join);
  const car=group.getObjectByName('driveway-rav4').clone();car.updateMatrixWorld(true);
  const mirrors=partsNamed(car,'mirror')
    .map(part=>new THREE.Box3().setFromObject(part,true)).sort((a,b)=>a.min.x-b.min.x);
  assert.equal(mirrors.length,2);
  for(const [index,box] of mirrors.entries()){
    const side=index===0?-1:1, x=side<0?box.min.x:box.max.x;
    const origin=new THREE.Vector3(x,box.getCenter(new THREE.Vector3()).y,.060).applyMatrix4(group.matrix);
    const direction=new THREE.Vector3(side,0,0).transformDirection(group.matrix);
    const [hit]=new THREE.Raycaster(origin,direction).intersectObject(curbs);
    assert(hit,'Curb intersects the horizontal ray at the mirror station');
    near(hit.distance,side<0?3.045:.545);
  }
});

test('the entrance gate slides open and closed alongside the parked driveway RAV4',()=>{
  const car=localBounds(group.getObjectByName('driveway-rav4'));
  const leaf=group.getObjectByName('drive-gate-sliding-leaf'),closedX=leaf.position.x;
  const motor=group.getObjectByName('drive-gate-motor').getWorldPosition(new THREE.Vector3());
  const camera=new THREE.PerspectiveCamera(55,1,.01,100);
  camera.position.copy(motor).add(new THREE.Vector3(0,0,2));camera.lookAt(motor);
  for(const opening of [true,false]){
    assert(driveGate.toggleAt(new THREE.Vector2(),camera));
    const start=performance.now();
    for(let step=0;step<=12;step++){
      driveGate.update(start+step*1000);
      const frame=localBounds(leaf);
      near(car.min.y-frame.max.y,.929);
      assert(!car.intersectsBox(frame));
    }
    near(leaf.position.x-closedX,opening?6.08:0);
  }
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
    const mirror=car.getObjectByName('rav4-mirror');
    for(const y of [car.position.y,mirror.position.clone().applyMatrix4(car.matrix).y])
      assert(route([1.37,y],[5.78,y])<.001,car.name+' stays walk-through');
  }
  assert(route([5.44,3.75],[6.15,3.75])<.001,'Walk up to the side wall under the cabinets');
  assert(route([1.60,5.50],[1.60,6.45])>.40,'New bench blocks a walker');
  assert(route([3.60,5.40],[3.60,6.05])<.001,'Aisle in front of garden tools stays clear');
  const parked=cars.filter(car=>car.userData.location==='garaż').map(car=>{
    const {min,max}=localBounds(car);
    return {ring:[[min.x,min.y],[max.x,min.y],[max.x,max.y],[min.x,max.y]].map(p=>world(...p))};
  });
  const wallFace=data.rooms.find(room=>room.id==='0.1').box[2];
  const rightCar=localBounds(group.getObjectByName('garage-right-rav4'));
  const aisleCenter=(rightCar.max.x+wallFace)/2;
  const vestibuleRoute=[[3.60,6.00],[aisleCenter,6.00],[aisleCenter,5.39],[6.89,5.39]];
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
    o.userData.kind==='garage-vehicle'||o.name.startsWith('garage-garden-')||
    bikeIds.has(o.name)||['garage-overhead-storage','garage-door-moto-head','garage-door-moto-rail','garage-door-torsion-shaft','garage-door-torsion-spring',
    'garage-door-cable-drum','garage-door-sj-reinforcement','garage-workbench-group'].includes(o.name))
    .flatMap(o=>bikeIds.has(o.name)
      ? componentBounds(o).map(box=>[o.name,box]) : [[o.name,localBounds(o)]]);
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
  checkHatchTravel(sections);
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
