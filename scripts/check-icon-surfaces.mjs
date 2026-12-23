import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const load = source => import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
const html = await readFile(new URL('../trzy-domy-3d/standalone.html', import.meta.url), 'utf8');
const imports = JSON.parse(html.split('<script type="importmap">')[1].split('</script>')[0]).imports;
const THREE = await load(Buffer.from(imports.three.split(',')[1], 'base64').toString('utf8').replaceAll("'three/core'", `'${imports['three/core']}'`));
const marker = 'const [source,garden,house,neighbors]=';
const start = html.indexOf(marker) + marker.length;
const [, , house] = JSON.parse(html.slice(start, html.indexOf(';\nconst landscaping=', start)));
const { addIconInterior } = await load(await readFile(new URL('../src/model/interior.js', import.meta.url), 'utf8'));
const { joinIconStorySurfaces } = await load(await readFile(new URL('../src/model/story-joints.js', import.meta.url), 'utf8'));
const data = JSON.parse(await readFile(new URL('../trzy-domy-3d/interior-data.json', import.meta.url), 'utf8'));
const interior = addIconInterior({ THREE, scene: new THREE.Scene(), house, data, joinStory: joinIconStorySurfaces });
interior.group.updateMatrixWorld(true);
const object = name => { const mesh = interior.group.getObjectByName(name); assert(mesh, name); return mesh; };
const close = (a, b, message) => assert(Math.abs(a - b) < 1e-5, `${message}: ${a} versus ${b}`);
function hits(mesh, origin, direction, far = 1) {
  const ray = new THREE.Raycaster(new THREE.Vector3(...origin).applyMatrix4(interior.group.matrix), new THREE.Vector3(...direction).transformDirection(interior.group.matrix), 0, far);
  return ray.intersectObject(mesh, false);
}
function bounds(mesh) { mesh.updateMatrix(); mesh.geometry.computeBoundingBox(); return mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrix); }
const contains = (p, ring) => { let inside = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const a = ring[i], b = ring[j]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside; } return inside; };

test('four prints face their rooms with every corner on solid wall, clear of fixtures and furniture', () => {
  const mounts = [
    ['hall-still-life','hall-front',[0,1],'Dzbanek i gruszka'],
    ['playroom-hare','facade-wing-end',[-1,0],'Zając w biegu'],
    ['bedroom-lake','u-room1',[0,-1],'Cisza nad jeziorem'],
    ['suite-lunaria','u-suite-hall',[1,0],'Miesiącznica'],
  ];
  const obstacles = interior.group.children.filter(m => m.isMesh && !m.name.startsWith('wall-art-'));
  for (const [id, wall, [nx, ny], title] of mounts) {
    const print = object('wall-art-'+id+'-print'), frame = object('wall-art-'+id+'-frame');
    const extent = bounds(frame), mid = extent.getCenter(new THREE.Vector3()), size = extent.getSize(new THREE.Vector3());
    assert.equal(print.material.name, title);
    for (const along of [-.493, 0, .493]) for (const high of [-.493, 0, .493]) {
      const origin = [mid.x + nx*.22 + size.x*along*Math.abs(ny), mid.y + ny*.22 + size.y*along*Math.abs(nx), mid.z + high*size.z];
      const dir = [-nx,-ny,0], support = hits(object(wall), origin, dir, .3)[0];
      assert(support && Math.abs(support.distance-.236)<1e-5, id+' is mounted on the wall');
      const facing = along || high ? frame : print;
      const face = hits(facing, origin, dir, .23)[0];
      assert(face && face.distance < support.distance, id+' faces the viewer');
      const visibleRay = new THREE.Raycaster(new THREE.Vector3(...origin).applyMatrix4(interior.group.matrix), new THREE.Vector3(...dir).transformDirection(interior.group.matrix), 0, face.distance);
      assert.equal(visibleRay.intersectObjects(obstacles,false)[0]?.object.name, undefined, id+' stays clear');
    }
  }
});

test('nursery panelling clears the floor-length window and door, and shelves have four wall supports', () => {
  const panelling = interior.group.children.filter(mesh => /^child-(wainscot|baseboard|picture-rail)-/.test(mesh.name));
  for (const [x, y, direction] of [[2.4, .58, -1], [5.54, 3.50, 1]]) {
    for (const z of [3.23, 3.55, 3.95]) {
      assert(panelling.every(mesh => !hits(mesh, [x, y, z], [0, direction, 0], .18).length));
    }
  }
  for (const shelf of [0, 1]) {
    const board = bounds(object('child-display-shelf-' + shelf));
    for (const bracket of [0, 1]) {
      const strap = bounds(object(`child-shelf-wall-strap-${shelf}-${bracket}`));
      const bearer = bounds(object(`child-shelf-bracket-${shelf}-${bracket}`));
      close(bearer.max.z, board.min.z, 'shelf rests on its bracket');
      close(strap.max.y, bounds(object('u-room1')).min.y, 'strap touches the partition');
    }
  }
});

test('open interior doorways match their rendered openings and collision bands', () => {
  for (const wall of data.walls.filter(wall => wall.finish !== 'clear-glass')) {
    const dx = wall.b[0] - wall.a[0], dy = wall.b[1] - wall.a[1], length = Math.hypot(dx, dy), ux = dx / length, uy = dy / length, base = wall.level ? 3.2 : 0;
    for (let i = 1; i < 80; i++) for (const h of [.04, 1.1, 2.08, 2.2]) {
      const u = length * i / 80; if (wall.doors.some(door => door.some(edge => Math.abs(edge - u) < 1e-6))) continue; const expected = !wall.doors.some(([lo, hi]) => u > lo && u < hi && h < 2.1);
      const x = wall.a[0] + ux * u, y = wall.a[1] + uy * u;
      if (wall.level && base + h >= interior.navigation.ceilingHeight(interior.localToWorld([x, y])) - .1) continue;
      const visible = hits(object(wall.id), [x + uy * .4, y - ux * .4, base + h], [-uy, ux, 0], .8).length > 0;
      assert.equal(visible, expected, `${wall.id}, u=${u}, h=${h}: visual opening`);
      const p = interior.localToWorld([x, y]);
      const collision = interior.navigation.obstacles.some(o => o.id.startsWith(wall.id + '-') && base + h > o.minZ && base + h < o.maxZ && contains(p, o.ring));
      assert.equal(collision, visible, `${wall.id}: collision agrees with rendered aperture`);
    }
  }
});

test('upper partitions reach the actual roof lining on both faces, including ridges and valleys', () => {
  for (const wall of data.walls.filter(w => w.level)) {
    const dx = wall.b[0] - wall.a[0], dy = wall.b[1] - wall.a[1], length = Math.hypot(dx, dy), ux = dx / length, uy = dy / length;
    for (let i = 1; i < 100; i++) for (const side of [-1, 1]) {
      const u = length * i / 100, d = side * wall.thickness / 2, x = wall.a[0] + ux * u - uy * d, y = wall.a[1] + uy * u + ux * d;
      const roof = interior.navigation.ceilingHeight(interior.localToWorld([x, y]));
      assert(hits(object(wall.id), [x - uy * side * .01, y + ux * side * .01, roof - .002], [uy * side, -ux * side, 0], .02).length, `${wall.id} has ceiling gap at ${x},${y}`);
    }
  }
});

test('single upper floor has no holes or extra surfaces across the declared walkable floor', () => {
  const top = object('upper-oak-finish'), base = object('upper-structure');
  for (let x = .111; x < 14.64; x += .21) for (let y = .11; y < 18.13; y += .213) {
    const world = interior.localToWorld([x, y]);
    const expected = interior.navigation.floors.some(f => f.z === 3.2 && contains(world, f.ring));
    const finishHits = hits(top, [x, y, 3.5], [0, 0, -1], .31);
    const inset=data.atticSection.eaveToFinishedWallFaceM/2;
    const insideGlazing=[-inset,inset].every(dx=>[-inset,inset].every(dy=>contains([x+dx,y+dy],data.exterior.upper)));
    assert.equal(finishHits.length > 0, expected&&insideGlazing, `Accessible floor/nav mismatch at ${x},${y}`);
    if (expected&&insideGlazing) { close(finishHits[0].point.z, 3.2, 'Oak floor top'); const insideLowerWall=interior.navigation.obstacles.some(o=>o.id.startsWith('facade-')&&o.minZ<2.8&&o.maxZ>=2.8&&contains(world,o.ring));
      if(!insideLowerWall)assert(hits(base, [x, y, 2.7], [0, 0, 1], .11).length, 'Exposed ground ceiling remains continuous'); }
  }
  assert(!interior.group.children.some(mesh => /^upper-(slab|finish)-\d/.test(mesh.name)), 'No coincident per-cell floor surfaces');
});

test('counter tops have no overlapping exposed body faces and exterior walls have one surface', () => {
  for (const item of data.furniture.filter(f => f.type === 'counter')) {
    const body = bounds(object(item.id + '-body')), top = bounds(object(item.id + '-top'));
    close(body.max.z, top.min.z, item.id + ' adjoining solids');
    const thickness=item.id==='kitchen-island'?.012:.050;
    close(top.max.z-body.max.z,thickness,item.id+' working slab thickness');
  }
  assert(!interior.group.children.some(mesh => mesh.name.endsWith('-charred-exterior')), 'No extra nearly coplanar exterior shell');
  for (const mesh of interior.group.children.filter(m => m.isMesh)) for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) assert(!material.polygonOffset, 'No depth offset masking');
});

test('mirrored lower flight has a right-hand guard and the upper flight protects its open side', () => {
  const s=data.stairs,[sx,sy,ex,ey]=s.box,turn=sy+(s.rises/2-1)*s.tread,half=s.floorHeight/2;
  for(const [id,edge,y,dir,base] of [['lower',sx,sy,1,0],['upper',ex-s.width,turn,-1,half]]){
      const name='stair-'+id+'-left',screen=object(name+'-perforated-infill');
      const removed='stair-'+id+'-right';
      assert(!interior.group.children.some(mesh=>mesh.name.startsWith(removed)),'Removed guard has no visible components');
      assert(!interior.navigation.obstacles.some(o=>o.id.startsWith(removed)),'Removed guard has no collision');
      const ramp=interior.navigation.ramps.find(r=>r.id==='stair-'+id);
      const forward=new THREE.Vector2(...ramp.end).sub(new THREE.Vector2(...ramp.start));
      const atEdge=new THREE.Vector2(...interior.localToWorld([edge,y])).sub(new THREE.Vector2(...ramp.start));
      assert.equal(Math.sign(forward.cross(atEdge)),id==='lower'?-1:1,'Handedness in the mirrored scene');
      const top=object(name+'-top'),material=screen.material,alpha=material.alphaMap;
      assert.equal(material.color.getHex(),top.material.color.getHex());
      assert(material.transparent&&alpha?.isDataTexture&&alpha.generateMipmaps,'Perforations use a filtered alpha mask');
      const values=alpha.image.data.filter((_,i)=>i%4===1);
      assert(values.some(v=>v===0)&&values.some(v=>v===255),'Open and solid portions');
      assert(screen.geometry.attributes.position.count<60,'No per-hole geometry');
      for(let i=0;i<s.rises/2-1;i++){
        const fraction=id==='lower'&&i===0?.75:.5;
        const py=y+dir*(i+fraction)*s.tread,treadZ=base+(i+1)*s.floorHeight/s.rises;
        assert(hits(screen,[edge-.06,py,treadZ+.015],[1,0,0],.12).length,'Infill meets each tread');
        assert(!hits(screen,[edge-.06,py,treadZ-.02],[1,0,0],.12).length,'Infill follows the stair folds');
        const guardZ=base+1.12+half*(i+fraction)/(s.rises/2-1);
        assert(hits(screen,[edge-.06,py,guardZ-.02],[1,0,0],.12).length,'Infill reaches sloping handrail');
        assert(interior.navigation.obstacles.some(o=>o.id===name+'-'+i&&contains(interior.localToWorld([edge,py]),o.ring)));
      }
  }
  const rear=object('facade-wing-rear'),landingSide=object('landing-lower-perforated-infill');
  for(const height of [.02,.55,1.10]){
    const above=half+height;
    assert(hits(landingSide,[sx-.05,(turn+ey)/2,above],[1,0,0],.10).length);
    for(const x of [sx+.002,sx+.25,(sx+ex)/2,ex-.002]){
      const hit=hits(rear,[x,ey-.1,above],[0,1,0],.15)[0];
      assert(hit,'A single rear wall encloses the entire landing');
      close(hit.distance,.1,'Landing meets plaster at rear edge');
    }
    assert(hits(object('office-stair-partition'),[ex-.1,(turn+ey)/2,above],[1,0,0],.15).length);
  }
  assert(!interior.group.children.some(m=>m.name.startsWith('landing-back')));
  assert(!interior.navigation.obstacles.some(o=>o.id==='landing-back'));
  assert(!interior.group.children.some(m=>m.name.startsWith('landing-upper')));
  assert(!interior.navigation.obstacles.some(o=>o.id==='landing-upper'));
  const joint=new THREE.Vector3(sx,turn,half+1.12);
  for(const name of ['stair-lower-left-top','landing-lower-top']){
    const rail=object(name),halfLength=rail.geometry.parameters.height/2;
    const ends=[-halfLength,halfLength].map(v=>new THREE.Vector3(0,v,0).applyMatrix4(rail.matrix));
    assert(ends.some(end=>end.distanceTo(joint)<1e-5),'Handrail joins landing at '+name);
  }
  assert(!interior.group.getObjectByName('upper-void-rim'));
  for(const post of interior.group.children.filter(m=>m.name.startsWith('upper-void-edge-post-'))){
    const b=bounds(post);
    close(b.min.z,s.floorHeight,'Post reaches structural floor');
    for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y]){
      assert(hits(object('upper-oak-finish'),[x,y,s.floorHeight+.05],[0,0,-1],.07).length,'Whole foot of post over slab');
    }
  }
  const oldWing=['upper-stair-edge','upper-stair-rear','upper-stair-rim'];
  assert(!interior.group.children.some(mesh=>oldWing.some(prefix=>mesh.name.startsWith(prefix))));
  assert(!interior.navigation.obstacles.some(o=>oldWing.some(prefix=>o.id.startsWith(prefix))));
  for(const x of [sx-.04,sx+.04])for(const y of [data.void.box[1]+.12,ey-.12]){
    assert(!hits(object('upper-oak-finish'),[x,y,s.floorHeight+.15],[0,0,-1],.25).length,'Former extension lay between two voids');
  }
});

test('the lounge sideboard fills the lower flight width and meets the third folded tread', () => {
  const flight=object('stair-lower-folded-flight'),top=bounds(object('stair-sideboard-top'));
  const end=bounds(object('stair-sideboard-left-end')),rear=bounds(object('stair-sideboard-right-end'));
  const stairs=bounds(flight),rearY=data.stairs.box[3];
  close(end.min.x,stairs.min.x,'Front flush with exposed stair edge');
  close(end.max.x,stairs.max.x,'Back reaches stair partition');
  assert(rearY-rear.max.y>=0 && rearY-rear.max.y<.003,'Rear scribe gap');
  const thirdRiser=stairs.min.y+2*data.stairs.tread,thirdTread=top.max.z;
  for(const x of [stairs.min.x+.01,(stairs.min.x+stairs.max.x)/2,stairs.max.x-.01]){
    const underside=hits(flight,[x,thirdRiser+.12,thirdTread],[0,0,1],.003)[0];
    const riser=hits(flight,[x,end.min.y,thirdTread-.05],[0,-1,0],.003)[0];
    assert(underside && underside.distance>.0001,'Worktop fits directly under the tread without intersecting it');
    assert(riser && riser.distance>.0001,'End meets the folded riser across the stair width');
  }
});

test('stair folds meet the partition flush and screen every tread and riser from the backing', () => {
  const {box:[sx,sy,ex,ey],width,rises,tread,floorHeight}=data.stairs;
  const edge=sx+width,steps=rises/2-1,turn=sy+steps*tread,half=floorHeight/2,rise=floorHeight/rises;
  const lower=bounds(object('stair-lower-folded-flight')),upper=object('stair-upper-folded-flight');
  const backing=interior.group.children.filter(m=>m.name.startsWith('office-backing-'));
  close(lower.max.x,edge,'Lower tread against wall');close(bounds(upper).min.x,edge,'Return flight flush with wall');
  for(const wall of backing){
    const b=bounds(wall),y=(b.min.y+b.max.y)/2;
    close(b.min.x,edge,'Plaster face continuous along lower flight');
    assert.equal(hits(wall,[b.max.x+.015,y,b.max.z-.025],[-1,0,0],.02).length,0,'No buried cabinet-side face bleeds through steel at grazing angles');
  }
  for(let i=0;i<steps;i++){
    const y=turn-i*tread;
    for(const x of [edge+.003,edge+.07,edge+.135,ex-.02]){
      for(const fraction of [.07,.53,.95]){
        const origin=[x,y+.04,half+(i+fraction)*rise],direction=[0,-1,0];
        const hit=hits(upper,origin,direction,.07)[0];
        assert(hit,'Every upper riser is solid');
        for(const wall of backing)assert(hits(wall,origin,direction,.07).every(h=>h.distance>=hit.distance+.008),'Backing stays behind the riser');
      }
      for(const depth of [.001,.014,.14,tread-(i===steps-1?.011:.001)]){
        const origin=[x,y-depth,half+(i+1)*rise+.04],direction=[0,0,-1];
        const hit=hits(upper,origin,direction,.07)[0];
        assert(hit,'Every upper tread is solid');
        for(const wall of backing)assert(hits(wall,origin,direction,.07).every(h=>h.distance>=hit.distance+.008),'Backing stays below the tread');
      }
    }
    const py=sy+(i+.5)*tread,z=(i+.5)*rise;
    assert(backing.some(wall=>hits(wall,[edge-.02,py,z],[1,0,0],.021).length),'No strip of floor beside lower treads');
  }
  close(bounds(object('stair-landing')).max.y,ey,'Landing reaches back wall');
  const steel=object('stair-lower-left-top').material;
  for(const name of ['upper-void-edge','upper-stair-hall-side','upper-stair-hall-front']){
    assert.equal(object(name+'-top').material,steel);
    for(const post of interior.group.children.filter(m=>m.name.startsWith(name+'-post-')))assert.equal(post.material,steel);
    const pane=object(name+'-glass-0').material;
    assert(pane.transparent&&pane.opacity<.3&&!pane.alphaMap,'Clear glass retained');
  }
});

test('indigo on the stair flank follows the lower treads while the hall and office retain their finishes', async () => {
  const {applyRealisticSurfaces}=await load(await readFile(new URL('../src/model/surface-realism.js',import.meta.url),'utf8'));
  const model=interior.group.clone();
  await applyRealisticSurfaces({THREE,scene:model,mats:{},renderer:{capabilities:{getMaxAnisotropy:()=>1}}});
  model.updateMatrixWorld(true);
  const frontPaint=model.getObjectByName('hall-painted-ceiling').material;
  const faceAt=(origin,direction)=>{
    const ray=new THREE.Raycaster(new THREE.Vector3(...origin).applyMatrix4(model.matrix),
      new THREE.Vector3(...direction).transformDirection(model.matrix),0,.4);
    const [hit]=ray.intersectObject(model);
    assert(hit,'Missing surface at '+origin);
    return Array.isArray(hit.object.material)?hit.object.material[hit.face.materialIndex]:hit.object.material;
  };
  const officePaint=faceAt([10.85,9.5,1.40],[0,-1,0]);
  const plaster=model.getObjectByName('office-backing-flight-0').material[0];
  assert.equal(plaster.map,null);assert.equal(plaster.bumpMap,null);
  const indigo=faceAt([8.78,9.36,1.4],[1,0,0]);
  assert.equal(indigo.map,null);
  assert.equal(indigo.bumpMap,null);
  assert.equal(indigo.normalMap,null);
  assert.equal(indigo.color.getHex(),0x414a89);
  for(const x of [8.92,9.02,9.06,9.45,9.78])for(const z of (x===9.45?[.02,.78,1.40,2.70]:[.10,1.40,2.70]))
    assert.equal(faceAt([x,9.02,z],[0,1,0]),frontPaint,'Hall front at '+[x,z]);
  for(const y of [9.222,9.225,9.228])for(const z of [.10,1.40,2.70])
    assert.equal(faceAt([9.00,y,z],[1,0,0]),frontPaint,'Hall return at '+[y,z]);
  const {box:[sx,sy],width,tread,rises,floorHeight}=data.stairs,steps=rises/2-1,rise=floorHeight/rises;
  const flank=(y,z)=>faceAt([sx+width-.12,y,z],[1,0,0]);
  for(let i=0;i<steps;i++){
    const y=sy+(i+.5)*tread,lower=(i+1)*rise,upper=floorHeight-(i+1)*rise;
    for(const z of [.045,lower-.014])assert.equal(flank(y,z),plaster,'Below lower tread '+[i,y,z]);
    assert.equal(flank(y,lower+.004),indigo,'Immediately above lower tread '+i);
    for(const fraction of [.1,.5,.9]){
      const z=lower+(upper-lower)*fraction;
      assert.equal(flank(y,z),indigo,'Between flights at '+[y,z]);
    }
    assert.equal(flank(y,upper-.014),indigo,'Just under upper flight '+i);
    const riserY=sy+i*tread,mid=(i+.5)*rise;
    if(i>0){
      assert.equal(flank(riserY-.002,mid),indigo,'Before lower riser '+i);
      assert.equal(flank(riserY+.014,mid),plaster,'Beyond lower riser '+i);
    }
  }
  for(let i=1;i<steps;i++){
    const section=model.getObjectByName('office-backing-flight-'+i);
    const neighbour=model.getObjectByName('office-backing-flight-'+(i-1));
    const seam=bounds(section).max.y;
    for(const wall of [section,neighbour])
      assert.equal(hits(wall,[sx+width+.04,seam-.01,1],[0,1,0],.02).length,0,'No buried faces at '+seam);
  }
  assert.equal(officePaint.map,null);assert.equal(officePaint.bumpMap,null);assert.notEqual(officePaint,plaster);
  assert.equal(faceAt([9.95,11.7,2.1],[-1,0,0]),officePaint,'Office side of the stair partition');
  assert.equal(flank(11.300,1.535),indigo,'Exposed sliver before the landing riser');
  assert.equal(flank(11.312,1.535),plaster,'Past the landing riser');
  assert.equal(flank(11.75,.6),plaster,'Below the landing');
});

test('upper hall guards block the drop and the normal staircase remains walkable both ways', async () => {
  const {createWalkMotion,createWalkCollision}=await load(await readFile(new URL('../src/model/walk.js',import.meta.url),'utf8'));
  const motion=createWalkMotion(createWalkCollision([]),interior.navigation);
  const {box:[sx,sy,ex,ey],width,floorHeight}=data.stairs;
  const lower=sx+width/2,upper=ex-width/2,landingY=ey-data.stairs.landingDepth/2;
  const moveTo=(x,y)=>{
    const [px,py]=motion.getState().position,[tx,ty]=interior.localToWorld([x,y]);
    const dx=tx-px,dy=ty-py;
    return motion.move(1,0,Math.hypot(dx,dy)/2.2,Math.atan2(dx,dy));
  };
  for(const [id,point,axis] of [['upper-stair-hall-side',[sx,sy+.5],0],['upper-stair-hall-front',[lower,sy],1]]){
    const origin=[...point,floorHeight+.6],direction=[0,0,0];
    origin[axis]-=.1;direction[axis]=1;
    assert(interior.group.children.filter(m=>m.name.startsWith(id+'-glass-')).some(m=>hits(m,origin,direction,.2).length));
    assert(interior.navigation.obstacles.some(o=>o.id===id&&o.minZ===floorHeight&&contains(interior.localToWorld(point),o.ring)));
  }
  for(const [start,target] of [[[sx-.5,sy+.5],[sx+.4,sy+.5]],[[lower,sy-.5],[lower,sy+.4]]]){
    motion.reset(interior.localToWorld([...start,floorHeight]));
    const stop=moveTo(...target),destination=interior.localToWorld(target);
    assert(Math.hypot(stop[0]-destination[0],stop[1]-destination[1])>.6);
    close(motion.getState().floorHeightM,floorHeight,'Upper hallway guard prevents falling');
  }
  motion.reset(interior.localToWorld([lower,sy-.5,0]));
  for(const [x,y,z] of [[lower,landingY,floorHeight/2],[upper,landingY,floorHeight/2],[upper,sy-.5,floorHeight],
    [upper,landingY,floorHeight/2],[lower,landingY,floorHeight/2],[lower,sy-.5,0]]){
    const final=moveTo(x,y),expected=interior.localToWorld([x,y]);
    close(final[0],expected[0],'Walk reaches x');close(final[1],expected[1],'Walk reaches y');
    close(motion.getState().floorHeightM,z,'Walk reaches correct floor');
  }
});

test('roof joins are checked against actual lining triangles, and exterior inner faces reach them', () => {
  const roof = interior.group.children.filter(m => m.name.startsWith('interior-roof-lining-'));
  for (const wall of data.walls.filter(w => w.level)) {
    const dx = wall.b[0] - wall.a[0], dy = wall.b[1] - wall.a[1];
    for (const t of [.07, .23, .51, .78, .94]) for(const side of [-1,1]) {
      const offset=side*(wall.thickness/2+.001)/Math.hypot(dx,dy);
      const x = wall.a[0] + dx * t - dy*offset, y = wall.a[1] + dy * t + dx*offset;
      const intersections = roof.flatMap(mesh => hits(mesh, [x, y, 3.2], [0, 0, 1], 6)).sort((a, b) => a.distance - b.distance);
      assert(intersections.length, 'Roof lining above ' + wall.id);
      close(intersections[0].point.z, interior.navigation.ceilingHeight(interior.localToWorld([x, y])), wall.id + ' roof matches source mesh');
    }
  }
  for (const [name, x, y, direction] of [['upper-main-side', .50, 2, [-1, 0, 0]], ['upper-front-wing', 12, 4.71, [0, -1, 0]], ['upper-rear-wing', 12, 12.21, [0, 1, 0]], ['upper-garage-side', 8, 2, [1, 0, 0]], ['upper-terrace-side', 8, 15, [1, 0, 0]]]) {
    const ceiling = interior.navigation.ceilingHeight(interior.localToWorld([x, y]));
    assert(hits(object(name), [x - direction[0] * .01, y - direction[1] * .01, ceiling - .002], direction, .02).length, name + ' closes wedge under sloped roof');
  }
});

function cylinderSpans(group) {
  const spans = [];
  for (const mesh of group.children.filter(item => item.geometry?.type === 'CylinderGeometry')) {
    const { radialSegments, heightSegments } = mesh.geometry.parameters;
    const positions = mesh.geometry.getAttribute('position');
    const ringCenter = start => {
      const sum = new THREE.Vector3();
      for (let i=0; i<radialSegments; i++) sum.add(new THREE.Vector3().fromBufferAttribute(positions,start+i));
      return sum.divideScalar(radialSegments);
    };
    const bottom = heightSegments*(radialSegments+1);
    const topCenter = ringCenter(0), baseCenter = ringCenter(bottom);
    const topRim = new THREE.Vector3().fromBufferAttribute(positions,0);
    const baseRim = new THREE.Vector3().fromBufferAttribute(positions,bottom);
    mesh.updateMatrix();
    for (let i=0; i<(mesh.isInstancedMesh ? mesh.count : 1); i++) {
      const matrix = mesh.matrix.clone();
      if (mesh.isInstancedMesh) {
        const instance = new THREE.Matrix4();
        mesh.getMatrixAt(i,instance);
        matrix.multiply(instance);
      }
      const top = topCenter.clone().applyMatrix4(matrix), base = baseCenter.clone().applyMatrix4(matrix);
      const radius = top.distanceTo(topRim.clone().applyMatrix4(matrix));
      const baseRadius = base.distanceTo(baseRim.clone().applyMatrix4(matrix));
      spans.push({ name:mesh.isInstancedMesh ? mesh.name+'['+i+']' : mesh.name, top, base, radius, baseRadius,
        axis:top.clone().sub(base).normalize(), center:top.clone().lerp(base,.5), height:top.distanceTo(base) });
    }
  }
  return spans;
}
const cylinders = cylinderSpans(interior.group);

test('shared glazing edges and guardrail junctions have one exposed cylinder each', () => {
  const seen = new Map(), cap = (point,radius) => [...point.toArray(),radius].map(value=>Math.round(value*1e5)).join(',');
  for (const { name,top,base,radius,baseRadius } of cylinders) {
    const key = [cap(top,radius),cap(base,baseRadius)].sort().join('|');
    assert(!seen.has(key), `${name} duplicates ${seen.get(key)}`);
    seen.set(key,name);
  }
  for (const item of data.furniture.filter(f => ['counter', 'cabinet', 'appliance'].includes(f.type))) {
    if(item.id.startsWith('office-under-stair-')){
      for(let i=0;i<item.doors;i++){
        const face=bounds(object(item.id+'-door-'+i)),knob=bounds(object(item.id+'-handle-'+i));
        assert(knob.max.x>face.max.x+.02,item.id+' knob projects beyond finished veneer');
      }
      continue;
    }
    const body = bounds(object(item.id + '-body'));
    for (const handle of interior.group.children.filter(m => m.name.startsWith(item.id + '-handle-'))) {
      const h = bounds(handle);
      assert(h.max.x > body.max.x + .02 || h.min.x < body.min.x - .02 || h.max.y > body.max.y + .02 || h.min.y < body.min.y - .02, item.id + ' handle projects beyond cabinet face');
    }
  }
});

test('collinear cylinders never contain even a partial duplicate span', () => {
  for (let i = 0; i < cylinders.length; i++) for (let j = i + 1; j < cylinders.length; j++) {
    const a = cylinders[i], b = cylinders[j];
    if (Math.abs(a.radius - b.radius) > 1e-7 || Math.abs(a.axis.dot(b.axis)) < 1 - 1e-7) continue;
    const delta = b.center.clone().sub(a.center), projection = delta.dot(a.axis);
    if (delta.clone().addScaledVector(a.axis, -projection).length() > 1e-5) continue;
    const overlap = Math.min(a.height / 2, projection + b.height / 2) - Math.max(-a.height / 2, projection - b.height / 2);
    assert(overlap <= 1e-5, `${a.name} partially overlaps ${b.name} by ${overlap}m`);
  }
});

test('furniture boxes have no duplicate exposed coplanar faces, including beds, chairs and sinks', () => {
  for (const item of data.furniture) {
    const boxes = interior.group.children.filter(m => m.userData.furnitureId === item.id && m.geometry?.type === 'BoxGeometry');
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const a = bounds(boxes[i]), b = bounds(boxes[j]);
      for (const axis of ['x', 'y', 'z']) for (const side of ['min', 'max']) {
        if (Math.abs(a[side][axis] - b[side][axis]) > 1e-5) continue;
        const overlap = ['x', 'y', 'z'].filter(v => v !== axis).every(v => Math.min(a.max[v], b.max[v]) - Math.max(a.min[v], b.min[v]) > 1e-5);
        assert(!overlap, `${boxes[i].name} and ${boxes[j].name} duplicate exposed ${side}.${axis} faces`);
      }
    }
  }
});

test('folded indigo steel follows all 18 rises, with thin treads and risers closing both runs', () => {
  const s=data.stairs,[sx,sy,ex]=s.box,steps=s.rises/2-1,run=steps*s.tread,half=s.floorHeight/2,rise=s.floorHeight/s.rises;
  for(const [id,x,front,dir,base] of [['lower',sx+s.width/2,sy,1,0],['upper',ex-s.width/2,sy+run,-1,half]]){
    const flight=object('stair-'+id+'-folded-flight');
    assert.equal(flight.material.color.getHex(),0x414a89);
    assert(flight.material.metalness>0&&flight.material.roughness>.4);
    close(bounds(flight).max.x-bounds(flight).min.x,s.width,'Flight width');
    for(let i=0;i<=steps;i++){
      const y=front+dir*i*s.tread,z=base+(i+1)*rise;
      const riser=hits(flight,[x,y-dir*.04,z-rise*.5],[0,dir,0],.09);
      assert(riser.length>=2,'Both surfaces of riser '+i);
      close(riser.at(-1).distance-riser[0].distance,.009,'Sheet thickness across riser');
      if(i===steps)continue;
      const tread=hits(flight,[x,y+dir*.13,z+.035],[0,0,-1],.09);
      close(tread[0].point.z,z,'Tread height');close(tread.at(-1).point.z,z-.009,'Open underside');
    }
    close(bounds(flight).min.z,base,'First riser reaches floor or landing');
    close(bounds(flight).max.z,base+half,'Last riser reaches landing or floor');
  }
  const landing=bounds(object('stair-landing'));
  close(landing.min.y,sy+run,'Landing at turn');close(landing.max.z,half,'Intermediate landing top');
  assert(!interior.group.children.some(mesh=>mesh.name.startsWith('stair-stringer-')));
});

test('the kitchen and hall share terracotta paint on the real kitchen soffit', () => {
  const ceiling=object('kitchen-painted-ceiling');
  assert.equal(ceiling.material,object('hall-painted-ceiling').material);
  for(const [x,y] of [[.55,9.24],[2.13,8.61],[4,9.65],[6.48,10.25],[6.73,9.24],[7.4,9.8],[7.91,10.27]]){
    const from=[x,y,2.72],up=[0,0,1];
    assert(hits(ceiling,from,up,.11).length);
    assert(hits(object('upper-structure'),from,up,.11).length);
  }
  for(const [x,y] of [[.55,8.70],[4,10.35],[4,11.5],[4,14],[1.5,8.20],[7.4,8.6],[7.4,9.18],[7.4,10.33],[data.stairs.box[0]+.03,9.8],[data.stairs.box[0]+.06,10.1]])
    assert.equal(hits(ceiling,[x,y,2.72],[0,0,1],.11).length,0);
});

test('flush door jambs and heads match the hall on one side and the adjoining room on the other',()=>{
  const paint=object('hall-painted-ceiling').material;
  for(const [id,axis,side] of [['office',1,-1],['playroom',0,-1],['ground-bath',1,1]]){
    const leaf=object('hall-flush-'+id+'-leaf');
    const room=leaf.material[leaf.parent.userData.side===1?3:2];
    for(const part of ['start','end','head']){
      const jamb=object('lining-'+id+'-'+part);
      for(const sign of [-1,1]){
        const origin=jamb.position.toArray(),direction=[0,0,0];
        origin[axis]+=.25*sign;
        direction[axis]=-sign;
        const hit=hits(jamb,origin,direction,.3)[0];
        const material=Array.isArray(jamb.material)?jamb.material[hit.face.materialIndex]:jamb.material;
        assert.equal(material.color.getHex(),(sign===side?paint:room).color.getHex(),jamb.name+' side '+sign);
      }
    }
  }
});

test('terracotta faces and ceiling stay within the ground hall and both concealed doors swing clear', () => {
  const paint=object('hall-painted-ceiling').material;
  assert.equal(paint.color.getHex(),0xc77d59);
  for(const [wall,indices] of [['guest-inner',[0,1,2,3]],['guest-office',[0,1,2,3]],['hall-front',[0,1]],['garage-hall',[0,1,2]],['garage-hall-return',[0,1]]]){
    const mesh=object(wall);
    assert.deepEqual(mesh.geometry.groups.map(g=>g.materialIndex),indices,'One draw group per paint color on '+wall);
  }
  const requestedFace=(name,x,y,dx,dy,z=1.4)=>{
    const hit=hits(object(name),[x,y,z],[dx,dy,0],.45)[0];assert(hit,name+' surface');
    return Array.isArray(hit.object.material)?hit.object.material[hit.face.materialIndex]:hit.object.material;
  };
  for(const probe of [['guest-inner',11.10,8.08,1,0],['guest-office',9.95,9.15,0,1],['hall-front',8.88,8.18,0,-1]])
    assert.equal(requestedFace(...probe),paint);
  for(const probe of [['garage-hall-return',6.85,8.25,-1,0],['garage-hall-return',6.85,8.75,-1,0],
    ['garage-hall-return',6.38,8.80,1,0],['garage-hall-return',6.56,9.29,0,-1]])
    assert.equal(requestedFace(...probe),paint,'Hall paint wraps the exposed pier at '+probe.slice(1,3));
  assert.equal(requestedFace('garage-hall',6.8,7.80,-1,0),object('vestibule-painted-ceiling').material);
  for(const probe of [['guest-inner',11.46,8.08,-1,0],['guest-inner',11.10,6.9,1,0],['guest-office',12.9,9.11,0,1],['hall-front',8.88,7.72,0,1]])
    assert.notEqual(requestedFace(...probe),paint);
  const ceiling=object('hall-painted-ceiling');
  for(const [x,y,expected] of [[9.2,8.55,true],[10.5,9.21,true],[7.3,8.22,true],[6.72,8.40,true],[6.72,8.63,true],
    [6.55,8.52,false],[6.62,7.90,false],[6.62,8.68,false],[10.2,7.7,false],[11.45,8.7,false],[10.3,9.6,false],[5.8,8.9,false],[8.2,9.45,false]])
    assert.equal(hits(ceiling,[x,y,2.70],[0,0,1],.12).length>0,expected,'Hall ceiling at '+[x,y]);
  for(const [id,wall,x,y,dx,dy] of [['office','guest-office',10.70,9.07,0,1],['playroom','guest-inner',11.05,8.62,1,0]]){
    const leaf=object('hall-flush-'+id+'-leaf'),door=leaf.parent;
    const side=door.userData.side;
    assert.equal(leaf.material[side===1?2:3],paint);
    assert.equal(leaf.material[side===1?3:2].color.getHex(),id==='office'?0xaec4cd:0xb7ccaf);
    const ray=()=>hits(leaf,[x,y,1.25],[dx,dy,0],.32);
    interior.updateHallDoors(null);interior.group.updateMatrixWorld(true);
    assert(ray().length,'Closed door covers the aperture');
    close(ray()[0].distance,.15,'Leaf and hallway plaster are flush');
    const observer=new THREE.Vector3(...interior.localToWorld([x,y,1.7]));
    interior.updateHallDoors(observer);interior.group.updateMatrixWorld(true);
    close(Math.abs(door.rotation.z-door.userData.closedYaw),Math.PI/2,'Opens inward');
    assert(!ray().length,'Open door clears pedestrian approach');
    const hinge=door.position,along=new THREE.Vector3(Math.cos(door.userData.closedYaw),Math.sin(door.userData.closedYaw),0);
    const inward=new THREE.Vector3(along.y*side,-along.x*side,0);
    for(const direction of [-1,1])for(const metres of [.60,.75,.90]){
      const local=hinge.clone().addScaledVector(along,.44).addScaledVector(inward,direction*metres);
      const walker=new THREE.Vector3(...interior.localToWorld([local.x,local.y,1.70]));
      interior.updateHallDoors(walker);interior.group.updateMatrixWorld(true);
      const insideDoor=door.worldToLocal(walker.clone()),nearestX=THREE.MathUtils.clamp(insideDoor.x,0,door.userData.width);
      assert(Math.hypot(insideDoor.x-nearestX,insideDoor.y)>.28+.044,'Swing clears walking capsule on both approaches');
      if(direction===1)close(Math.abs(door.rotation.z-door.userData.closedYaw),Math.PI/2,'Held open throughout the inward swing area');
    }
    assert(!interior.group.children.some(m=>m.name.startsWith(wall+'-opening-')),'No projecting trim');
    interior.updateHallDoors(null);interior.group.updateMatrixWorld(true);
  }
});

test('all twelve panel doors use their specified handing, room finishes and usable walking openings on the correct floor', async () => {
  const {createWalkCollision}=await load(await readFile(new URL('../src/model/walk.js',import.meta.url),'utf8'));
  const expected=[
    ['garage-utility',-1,0,-1],['garage-entry',-1,1,0],
    ['ground-bath',-1,0,1],['playroom',-1,1,0],['office',1,0,1],
    ['bedroom-one',-1,0,-1],['family-bath',1,1,0],['bedroom-two',-1,-1,0],
    ['laundry',1,-1,0],['private-bath',1,1,0],['dressing',-1,-1,0],['main-bedroom',1,-1,0],
  ];
  const items=data.walls.flatMap(wall=>(wall.doorLeaves??[]).map((spec,i)=>({wall,spec,opening:wall.doors[i]})));
  assert.deepEqual(items.map(i=>i.spec.id).sort(),expected.map(([id])=>id).sort());
  const paints={wall:0xe9e3d7,coral:0xc77d59,garage:0x505b57,oat:0xddd4c5,linen:0xc8c2b5,
    vestibule:0xd7dbcb,playroom:0xb7ccaf,office:0xaec4cd,
    familyBath:0xc8bca9,privateBath:0xb59e87,groundBath:0x81462f};
  for(const [id,hand,openX,openY] of expected){
    const {wall,spec,opening:[lo,hi]}=items.find(item=>item.spec.id===id),base=wall.level?data.levels.upper:0;
    const [x,y]=wall.a,tangent=new THREE.Vector2(...wall.b).sub(new THREE.Vector2(x,y)).normalize();
    const normal=new THREE.Vector2(-tangent.y,tangent.x),mid=new THREE.Vector2(x,y).addScaledVector(tangent,(lo+hi)/2);
    const door=object('hall-flush-'+id),leaf=object(door.name+'-leaf'),{width,closedYaw}=door.userData;
    close(door.position.z,base,id+' storey');close(Math.cos(closedYaw)*tangent.x+Math.sin(closedYaw)*tangent.y,hand,id+' hinge');
    const near=(offset,z)=>[mid.x+normal.x*offset,mid.y+normal.y*offset,z];
    const walk=createWalkCollision(interior.navigation.obstacles.filter(o=>o.minZ<base+1.7&&o.maxZ>base+.00001));
    const crossing=[-.31,.31].map(offset=>interior.localToWorld(near(offset,base)).slice(0,2));
    assert(!walk.pathBlocked(...crossing),id+' capsule crosses the full partition');
    interior.updateHallDoors(null);interior.group.updateMatrixWorld(true);
    for(const face of [-1,1]){
      const hit=hits(leaf,near(face*.2,base+1.42),[-face*normal.x,-face*normal.y,0],.4)[0];
      assert(hit,id+' closed');const finish=face===1?spec.leftFinish:spec.rightFinish;
      assert.equal(hit.object.material[hit.face.materialIndex].color.getHex(),paints[finish],id+' room facing '+finish);
    }
    const feet=leaf.position.z-leaf.geometry.parameters.depth/2;
    assert(feet>(wall.level?.023:.008)&&feet<.04,'Undercut over finished floor');
    for(const offset of [-.31,-.12,0,.12,.31]){
      const eye=new THREE.Vector3(...interior.localToWorld(near(offset,base+1.7)));
      interior.updateHallDoors(eye);interior.group.updateMatrixWorld(true);
      if(spec.slide){
        close((door.position.x-door.userData.x)/(width+.006),openX,id+' pocket direction X');
        close((door.position.y-door.userData.y)/(width+.006),openY,id+' pocket direction Y');
      }else{
        close(Math.cos(door.rotation.z),openX,id+' open leaf X');close(Math.sin(door.rotation.z),openY,id+' open leaf Y');
      }
      const p=leaf.worldToLocal(eye.clone());leaf.geometry.computeBoundingBox();
      assert(leaf.geometry.boundingBox.distanceToPoint(p)>.28,id+' moving panel clears walker');
    }
    interior.updateHallDoors(new THREE.Vector3(...interior.localToWorld(near(0,wall.level?1.7:4.9))));
    close(door.rotation.z,closedYaw,id+' closed on other storey');close(door.position.x,door.userData.x,'Other floor X');close(door.position.y,door.userData.y,'Other floor Y');
  }
  interior.updateHallDoors(null);
});

test('both exposed faces of the main entrance door match the indigo stair steel',()=>{
  interior.updateHallDoors(null);interior.group.updateMatrixWorld(true);
  const leaf=object('entry-main-door-leaf'),stair=object('stair-lower-folded-flight');
  const ray=new THREE.Raycaster();
  for(const side of [-1,1]){
    ray.set(new THREE.Vector3(...interior.localToWorld([7.4,4.45+side*.55,1.35])),
      new THREE.Vector3(0,-side,0).transformDirection(interior.group.matrix));
    assert.equal(ray.intersectObjects(interior.group.children,true)[0].object,leaf);
    assert.notEqual(object('entry-main-pull-'+side).material,leaf.material);
  }
  assert.equal(leaf.material,stair.material);assert.equal(leaf.material.color.getHex(),0x414a89);
  assert.notEqual(object('facade-front-wing-opening-0-frame-1').material,leaf.material);
});

test('bespoke front, glass, pantry and garden leaves carry their hardware and clear their fixed neighbours', () => {
  const route=[
    ['front-entry-door','entry-main-door-leaf','entry-main-pull-1',[7.4,4.45],[0,1]],
    ['vestibule-glass-door','vestibule-screen-leaf-clear-glass','vestibule-leaf-pull-1',[7.45,7.95],[0,1]],
    ['concealed-pantry-door','kitchen-pantry-closed-leaf','kitchen-pantry-leaf-pull',[1.5,9.18],[0,1]],
    ['garden-terrace-slider','terrace-slider-glass','terrace-slider-pull',[8.205,15.93],[1,0]],
    ['living-garden-slider','living-slider-glass','living-slider-pull',[4.25,16.785],[0,1]],
  ];
  for(const [id,leafName,handleName,[x,y],[nx,ny]] of route){
    const door=object(id),leaf=object(leafName),pull=object(handleName);
    assert(door.getObjectById(pull.id)&&door.getObjectById(leaf.id),id+' hardware travels with the leaf');
    const scan=()=>hits(leaf,[x-.35*nx,y-.35*ny,1.3],[nx,ny,0],.7);
    interior.updateHallDoors(null);interior.group.updateMatrixWorld(true);
    assert(scan().length,id+' visible when closed');
    for(const approach of [-.35,0,.35]){
      const observer=new THREE.Vector3(...interior.localToWorld([x+approach*nx,y+approach*ny,1.7]));
      interior.updateHallDoors(observer);interior.group.updateMatrixWorld(true);
      assert(!scan().length,id+' opens the pedestrian route from either side');
    }
  }
  interior.updateHallDoors(null);interior.group.updateMatrixWorld(true);
});

test('white living roof slopes and light lengthwise oak survive surface assignment and batching', async () => {
  const {applyRealisticSurfaces}=await load(await readFile(new URL('../src/model/surface-realism.js',import.meta.url),'utf8'));
  const {batchStaticInteriorDetails}=await load(await readFile(new URL('../src/model/static-detail-batches.js',import.meta.url),'utf8'));
  const model=interior.group.clone();
  await applyRealisticSurfaces({THREE,scene:model,mats:{},renderer:{capabilities:{getMaxAnisotropy:()=>1}}});
  batchStaticInteriorDetails(THREE,model);
  model.updateMatrixWorld(true);
  const linings=model.children.filter(m=>m.name.startsWith('interior-roof-lining-'));
  for(const x of [1.65,6.70])for(const y of [10.6,12.3,15,16.98]){
    const hit=linings.flatMap(mesh=>hits(mesh,[x,y,3.25],[0,0,1],6))[0];
    assert(hit,'Roof above '+[x,y]);
    const paint=hit.object.material;
    assert.equal(paint.color.getHex(),0xf7f6f1);
    assert.equal(paint.map,null);assert.equal(paint.onBeforeCompile,THREE.Material.prototype.onBeforeCompile);
    assert(paint.roughness>.9);
  }
  const adjacent=linings.flatMap(mesh=>hits(mesh,[2,7,3.25],[0,0,1],6))[0];
  assert.equal(adjacent.object.material.color.getHex(),0xede8df);
  const timbers=model.children.filter(m=>/^(living-collar-tie-|gallery-truss-|bedroom-collar-tie-)/.test(m.name));
  assert.equal(timbers.length,22);
  const oak=timbers[0].material;
  assert.equal(oak.map.colorSpace,THREE.SRGBColorSpace);
  const {data:rgb}=oak.map.image;
  const red=new Set();
  for(let i=0;i<rgb.length;i+=4){
    assert(rgb[i]>175 && rgb[i+2]>105 && rgb[i]>rgb[i+1] && rgb[i+1]>rgb[i+2],'Light warm timber');
    red.add(rgb[i]);
  }
  assert(red.size>=20,'Growth rings vary across the face');
  for(const member of timbers){
    assert.equal(member.material,oak);
    const {position,uv}=member.geometry.attributes;
    for(let i=1;i<position.count;i++)
      close(uv.getY(i)-uv.getY(0),(position.getX(i)-position.getX(0))/2.65,member.name+' grain follows tie');
  }
});

test('room fixtures are suspended from the slab or the actual sloped lining, with walking headroom', () => {
 const counts={pantry:2,'plant-room':1,hall:3,guest:2,office:2,entry:3,bath:1,'upper-hall':5,'upper-stair':2,
  'upper-one':2,'upper-two':2,'upper-master':2,'upper-bath':2,'upper-laundry':1,'upper-private':1,'upper-dressing':1};
 const names=Object.entries(counts).flatMap(([zone,n])=>Array.from({length:n},(_,i)=>i?zone+'-'+(i+1):zone));
 for(const id of names){
  const name='light-fixture-'+id+'-',shade=object(name+'shade'),canopy=object(name+'canopy');
  assert.equal(shade.geometry.type,'LatheGeometry');
  const up=new THREE.Vector3(0,1,0).applyQuaternion(canopy.quaternion);
  const anchor=canopy.position.clone().addScaledVector(up,.0125);
  const upper=id.startsWith('upper-');
  assert.equal(object(name+'source').userData.circuit,upper?102:101);
  const roof=upper?interior.navigation.ceilingHeight(interior.localToWorld([anchor.x,anchor.y])):data.levels.groundCeiling;
  close(anchor.z,roof,id+' mounting height');
  const cord=bounds(object(name+'drop')),collar=bounds(object(name+'collar'));
  assert(cord.min.z<=collar.max.z && cord.max.z>=roof-.011,id+' connected drop');
  assert(bounds(shade).min.z-(upper?data.levels.upper:0)>2.30,id+' clear height');
 }
 const lights=interior.group.children.filter(child=>child.isPointLight);
 assert.equal(lights.length,names.length+2+5);
 for(const id of ['entry','family-basin','private-basins','ground-bath','living']){
  const lamp=object('sconce-light-'+id);
  const globe=object(id==='living'?'living-sconce-opal':id==='ground-bath'?'light-fixture-bath-sunburst-opal':'light-fixture-mood-'+id+'-opal');
  assert(lamp.isPointLight && lamp.intensity>0 && lamp.distance>=3);
  assert(lamp.position.distanceTo(globe.position)<.15);
 }
});

test('every part of the room 1.3 pendant clears the play net and fits below the roof', () => {
 const net=object('play-net-woven-bed-back');
 net.computeBoundingBox();
 const floor=bounds(object('upper-oak-finish')).max.z;
 for(const id of ['shade','diffuser','collar','drop','canopy']){
  const part=object('light-fixture-upper-two-'+id),vertices=part.geometry.attributes.position;
  const box=bounds(part);
  assert(box.min.z-floor>2.30,id+' clears the finished floor');
  assert(box.max.x<net.boundingBox.min.x || box.max.z<net.boundingBox.min.z,id+' clears the woven bed');
  for(let i=0;i<vertices.count;i++){
   const point=new THREE.Vector3().fromBufferAttribute(vertices,i).applyMatrix4(part.matrix);
   const roof=interior.navigation.ceilingHeight(interior.localToWorld(point.toArray()));
   assert(roof-point.z>=(id==='canopy'?-1e-6:.003),id+' crosses the roof at '+point.toArray());
  }
 }
});

test('play mat rests on the floor and the train track rests on the mat', () => {
  close(bounds(object('play-mat-woven-edge')).min.z, data.levels.ground, 'mat base');
  close(bounds(object('play-train-beech-track')).min.z, bounds(object('play-mat-woven-face')).max.z, 'track base');
});

test('surface finishing and static batching preserve smooth walls, flush painted leaves and independent door movement', async () => {
  const {applyRealisticSurfaces}=await load(await readFile(new URL('../src/model/surface-realism.js',import.meta.url),'utf8'));
  const {batchStaticInteriorDetails}=await load(await readFile(new URL('../src/model/static-detail-batches.js',import.meta.url),'utf8'));
  const scene=new THREE.Scene(),model=addIconInterior({THREE,scene,house,data}),get=name=>model.group.getObjectByName(name);
  const bespoke=['kitchen-pantry-closed-leaf','entry-main-door-leaf','vestibule-screen-leaf-clear-glass','terrace-slider-glass','living-slider-glass'];
  const authored=bespoke.map(name=>get(name).material);
  await applyRealisticSurfaces({THREE,scene,mats:{},renderer:{capabilities:{getMaxAnisotropy:()=>1}}});
  batchStaticInteriorDetails(THREE,model.group);
  for(const [i,name] of bespoke.entries())assert.equal(get(name).material,authored[i],name+' keeps its authored finish');
  const hall=get('hall-painted-ceiling').material;
  const paints=new Set();
  model.group.traverse(mesh=>{
    if(!mesh.isMesh)return;
    for(const mat of Array.isArray(mesh.material)?mesh.material:[mesh.material]){
      assert.notEqual(mat.map?.name,'plaster-albedo',mesh.name);
      assert.notEqual(mat.bumpMap?.name,'plaster-relief',mesh.name);
      if(mat.userData.surfaceProfile==='smoothPaint')paints.add(mat);
    }
  });
  assert(paints.size>=10);
  for(const paint of paints){
    assert.equal(paint.map,null);assert.equal(paint.bumpMap,null);assert.equal(paint.normalMap,null);
  }
  for(const [id,wall] of [['office','guest-office'],['playroom','guest-inner']]){
    const leaf=get('hall-flush-'+id+'-leaf'),side=leaf.parent.userData.side;
    assert.equal(leaf.material[side===1?2:3],hall);
    assert.equal(leaf.material[side===1?3:2],get(wall).material[2]);
  }
  const doors=model.group.children.filter(o=>o.userData.kind==='walk-door');
  assert.equal(doors.length,17);
  for(const door of doors){
    const {x,y,ux,uy,width,slide,closedYaw}=door.userData;
    model.updateHallDoors(new THREE.Vector3(...model.localToWorld([x+ux*width/2,y+uy*width/2,door.position.z+1.7])));
    if(slide)assert(Math.hypot(door.position.x-x,door.position.y-y)>=width);
    else close(Math.abs(door.rotation.z-closedYaw),Math.PI/2,door.name+' still swings after batching');
    model.updateHallDoors(null);
  }
});

test('omitting the appliance tower also omits its two hinges and cabinet-mounted switch', () => {
  const withoutTower={...data,furniture:data.furniture.filter(item=>item.id!=='kitchen-tall')};
  const model=addIconInterior({THREE,scene:new THREE.Scene(),house,data:withoutTower});
  for(const id of ['fridge','freezer'])assert(!model.group.getObjectByName('kitchen-'+id+'-door'));
  const index=data.electrical.points.findIndex(point=>point.support==='kitchen-tall-body');
  assert(index>=0 && !model.group.getObjectByName('loft-fixture-'+index+'-frame'));
  assert(model.group.getObjectByName('concealed-pantry-door'));
});

test('the house can omit the optional pantry cabinet and retain its walking doors', () => {
  const noPantry={...data,furniture:data.furniture.filter(item=>item.id!=='kitchen-pantry')};
  const model=addIconInterior({THREE,scene:new THREE.Scene(),house,data:noPantry});
  assert(!model.group.getObjectByName('concealed-pantry-door'));
  assert.equal(model.group.children.filter(o=>o.userData.kind==='walk-door').length,16);
  model.updateHallDoors(new THREE.Vector3(...model.localToWorld([1.5,8.52,1.7])));
  model.updateHallDoors(null);
});


test('pantry and garage paint covers only the interior faces and ceilings of each room', () => {
  const probes=[
    ['garage','facade-main-side',[1,4,1],[-1,0,0]],['garage','facade-garage',[.8,1,1],[0,-1,0]],
    ['garage','garage-back',[1.6,6,1],[0,1,0]],['pantry','garage-back',[1.6,7.1,1],[0,-1,0]],
    ['garage','garage-back',[3,6,1],[0,1,0]],['garage','facade-garage-side',[6,3,1],[1,0,0]],
    ['garage','entry-garage-jamb-return',[6,4.46,1],[1,0,0]],['garage','garage-hall',[6,6.1,1],[1,0,0]],
    ['pantry','garage-back',[3,7.1,1],[0,-1,0]],['pantry','kitchen-back',[3,8.1,1],[0,1,0]],
    ['pantry','pantry-technical',[3.3,7.5,1],[1,0,0]],['pantry','facade-main-side',[1,7.5,1],[-1,0,0]],
    ['neutral','garage-back',[4.2,7.1,1],[0,-1,0]],['neutral','kitchen-back',[3,9,1],[0,-1,0]],
    ['neutral','facade-main-side',[-.4,7.5,1],[1,0,0]],
  ];
  for(const [room,id,origin,direction] of probes){
    const mesh=object(id),hit=hits(mesh,origin,direction,.9)[0];
    assert(hit,id);const mat=Array.isArray(mesh.material)?mesh.material[hit.face.materialIndex]:mesh.material;
    assert.equal(mat.name.startsWith('Garage sage'),room==='garage',id);
    assert.equal(mat.name.startsWith('Pantry pale straw'),room==='pantry',id);
  }
  for(const [name,points] of [['pantry',[[.52,6.75],[3.58,8.31],[.55,9.16]]],['garage',[[.52,.52],[6.38,6.5],[6.39,4.45]]]]){
    const mesh=object(name+'-painted-ceiling');
    for(const [x,y] of points)assert(hits(mesh,[x,y,2.73],[0,0,1],.1).length);
    for(const [x,y] of [[4.2,7.3],[3,8.9],[7.2,5.6]])assert.equal(hits(mesh,[x,y,2.73],[0,0,1],.1).length,0);
  }
});

test('service-room walls and ceilings retain their smooth paint after surface finishing', async () => {
  const {applyRealisticSurfaces}=await load(await readFile(new URL('../src/model/surface-realism.js',import.meta.url),'utf8'));
  const group=new THREE.Group();group.name=interior.group.name;
  for(const id of ['garage-back','garage-painted-ceiling','pantry-painted-ceiling'])group.add(object(id).clone());
  const renderer={capabilities:{getMaxAnisotropy:()=>1}};
  await applyRealisticSurfaces({THREE,scene:group,mats:{},renderer});
  const [,garage,pantry]=group.children[0].material;
  for(const paint of [garage,pantry,...group.children.slice(1).map(mesh=>mesh.material)]){
    assert.equal(paint.map,null);
    assert.equal(paint.bumpMap,null);
  }
  assert.equal(pantry,group.children[2].material);
  assert.notEqual(garage.color.getHex(),pantry.color.getHex());
});

test('lichen, sage and mist follow each front room wall, its inward reveals and the actual ceiling edges',()=>{
  const paints={vestibule:0xd7dbcb,playroom:0xb7ccaf,office:0xaec4cd};
  const probes=[
    ['vestibule','garage-hall',[6.68,7.3,1],[-1,0,0]],['vestibule','entry-garage-jamb-return',[7,4.65,1],[-1,0,0]],
    ['vestibule','facade-front-wing',[8.1,4.92,1],[0,-1,0]],['vestibule','guest-inner',[11,5,1],[1,0,0]],
    ['vestibule','vestibule-bath-top',[10,6.1,1],[0,1,0]],['vestibule','bath-left',[8.3,7.5,1],[1,0,0]],
    ['vestibule','bath-left',[8.56,5.52,1],[0,1,0]],['vestibule','facade-front-wing',[8.57,4.57,1],[-1,0,0]],
    ['playroom','facade-front-wing',[13.7,4.93,1],[0,-1,0]],['playroom','facade-wing-end',[14,7,1],[1,0,0]],
    ['playroom','guest-office',[13,9.08,1],[0,1,0]],['playroom','guest-inner',[11.5,7.1,1],[-1,0,0]],
    ['office','guest-office',[13,9.65,1],[0,-1,0]],['office','facade-wing-end',[14,12,1],[1,0,0]],
    ['office','facade-wing-rear',[13,12,1],[0,1,0]],['office','office-stair-partition',[10,11.7,2.1],[-1,0,0]],
    ['office','facade-wing-end',[14.21,10.9,2.27],[0,0,1]],
  ];
  for(const [room,id,start,direction] of probes){
    const hit=hits(object(id),start,direction,.5)[0];assert(hit,id+' '+start);
    const mat=Array.isArray(hit.object.material)?hit.object.material[hit.face.materialIndex]:hit.object.material;
    assert.equal(mat.color.getHex(),paints[room],id+' '+start);
  }
  for(const [name,color,points,excluded] of [
    ['vestibule',paints.vestibule,[[7.7,4.72],[11.18,6.30],[8.48,7.95],[6.60,4.72]],[[8.65,6.52],[7.65,8.0],[6.52,5.1]]],
    ['playroom',0xdee7d9,[[11.35,4.72],[14.13,9.21]],[[11.18,4.84],[13.2,9.48]]],
    ['office',0xdee6e9,[[9.87,9.43],[14.13,12.20]],[[9.6,10.8],[13.1,9.24]]],
  ]){
    const ceiling=object(name+'-painted-ceiling');assert.equal(ceiling.material.color.getHex(),color);
    for(const [x,y] of points)assert(hits(ceiling,[x,y,2.75],[0,0,1],.1).length,name+' '+[x,y]);
    for(const [x,y] of excluded)assert.equal(hits(ceiling,[x,y,2.75],[0,0,1],.1).length,0);
  }
});
