const binShelterEdge = [[-21.937850541435182, 8.704866896383464], [-21.637850541621447, 1.7648668959736824]];
const binShelterYaw = Math.atan2(binShelterEdge[1][1] - binShelterEdge[0][1], binShelterEdge[1][0] - binShelterEdge[0][0]);
const binShelterCos = Math.cos(binShelterYaw), binShelterSin = Math.sin(binShelterYaw);
const binShelterStation = 1.55 + (-21.270 - binShelterEdge[0][0]) * binShelterCos + (6.910 - binShelterEdge[0][1]) * binShelterSin;
export const binCollectionLayout = {
  model: 'Konstal WS008001041', width: 3.25, depth: .80, height: 1.25, overallWidth: 3.31, overallDepth: .86,
  frontInset: 0, rear: .80, bayWidth: .65, parking: [-1.30, -.65, 0, .65, 1.30], parkV: .40,
  sillDepth: .12, streetCenter: 0, streetHalfWidth: 1.655, baseZ: .015, roadZ: -.010,
};
const binShelterBays = [
  ['Zmieszane', '#474d50'], ['Papier', '#376d9a'], ['Metale i tworzywa sztuczne', '#dda92d'], ['Szkło', '#428257'], ['Rezerwa', '#acafa2'],
];

export function binShelterPoint(u, v) {
  return [binShelterEdge[0][0] + (binShelterStation + u) * binShelterCos - v * binShelterSin,
    binShelterEdge[0][1] + (binShelterStation + u) * binShelterSin + v * binShelterCos];
}

function binShelterTools(THREE, root) {
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const metal = (name, color, metalness = .38) => new THREE.MeshStandardMaterial({name, color, metalness, roughness: .66});
  const finishes = {
    steel: metal('Profile ocynkowane, malowane antracytowe', '#30363b'),
    panel: metal('Blacha matowa BTX7016', '#3e474f', .32),
    chrome: metal('Stal nierdzewna szczotkowana', '#acada4', .76),
    dark: metal('Guma', '#292c2d', 0),
    plastic: binShelterBays.slice(0,4).map(([name, color]) => metal(name, color, .04)),
  };
  finishes.panel.roughness = .75;
  for (const plastic of finishes.plastic) plastic.side = THREE.DoubleSide;
  function mesh(parent, name, geometry, material, x, y, z) {
    const item = new THREE.Mesh(geometry, material);
    item.name = name; item.position.set(x, y, z); item.castShadow = true; item.receiveShadow = true; parent.add(item);
    return item;
  }
  function box(parent, name, x, y, z, width, depth, height, material) {
    const item = mesh(parent, name, unitBox, material, x, y, z); item.scale.set(width, depth, height); return item;
  }
  function group(parent, name, x = 0, y = 0, z = 0) {
    const item = new THREE.Group(); item.name = name; item.position.set(x, y, z); parent.add(item); return item;
  }
  function repeated(parent, name, material, boxes) {
    const part = new THREE.Object3D(), item = new THREE.InstancedMesh(unitBox, material, boxes.length);
    boxes.forEach(([x, y, z, w, d, h], i) => {
      part.position.set(x, y, z); part.scale.set(w, d, h); part.updateMatrix(); item.setMatrixAt(i, part.matrix);
    });
    item.name = name; item.castShadow = true; item.receiveShadow = true; parent.add(item); return item;
  }
  function cylinder(parent, name, x, y, z, radius, length, axis, finish) {
    const item = mesh(parent, name, new THREE.CylinderGeometry(radius, radius, length, 16), finish, x, y, z);
    if (axis === 'x') item.rotation.z = Math.PI / 2;
    if (axis === 'z') item.rotation.x = Math.PI / 2;
    return item;
  }
  const footprints = [];
  function barrier(id, x, y, w, d, enabled) {
    const ring = [[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]].map(([a,b]) => binShelterPoint(x+w*a,y+d*b));
    footprints.push({id: 'bin-shelter-' + id, parcel: '193', ring, enabled});
  }
  return {THREE, root, ...finishes, mesh, box, group, repeated, cylinder, barrier, footprints};
}

function fractionLabel(c,bin,index) {
  const name=binShelterBays[index][0].toLocaleUpperCase('pl');
  const material=new c.THREE.MeshStandardMaterial({color:'#f4f2e9',roughness:.84});
  if(typeof document!=='undefined') {
    const canvas=document.createElement('canvas');
    canvas.width=512; canvas.height=180;
    const ink=canvas.getContext('2d');
    ink.fillStyle='#f4f2e9'; ink.fillRect(0,0,canvas.width,canvas.height);
    ink.fillStyle='#15181a'; ink.font='bold 65px Arial, sans-serif';
    ink.textAlign='center'; ink.textBaseline='middle';
    const lines=index===2?['METALE I TWORZYWA','SZTUCZNE']:[name];
    lines.forEach((line,i)=>ink.fillText(line,256,90+(i-(lines.length-1)/2)*70,482));
    material.map=new c.THREE.CanvasTexture(canvas);
    material.map.colorSpace=c.THREE.SRGBColorSpace;
    material.color.set(0xffffff);
  }
  const label=c.mesh(bin,'fraction-label',new c.THREE.PlaneGeometry(.425,.149),material,0,-.301,.70);
  label.rotation.x=Math.PI/2+Math.atan((.315-.242)/(.88-.115));
  label.userData.text=name;
}

function binShelterWheelie(c, x, index) {
  const {THREE,box,mesh,chrome,dark} = c;
  const bin = c.group(c.root,'bin-shelter-wheelie-'+index,x,binCollectionLayout.parkV,binCollectionLayout.baseZ);
  bin.scale.set(.86,.89,.93);
  const plastic=c.plastic[index];
  fractionLabel(c,bin,index);
  const outline = (w,d) => [[-w+.035,-d],[w-.035,-d],[w,-d+.035],[w,d-.035],[w-.035,d],[-w+.035,d],[-w,d-.035],[-w,-d+.035]];
  const profiles = [[.115,.210,.242],[.88,.264,.315],[.985,.269,.32]];
  const vertices = profiles.flatMap(([z,w,d])=>outline(w,d).flatMap(([a,b])=>[a,b,z]));
  const indices=[];
  for(let layer=0;layer<profiles.length-1;layer++) for(let i=0;i<8;i++) {
    const a=layer*8+i,b=layer*8+(i+1)%8; indices.push(a,b,b+8,a,b+8,a+8);
  }
  for (let i=1; i<7; i++) indices.push(0,i+1,i);
  const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geo.setIndex(indices); geo.computeVertexNormals(); mesh(bin,'tapered-bin-body',geo,plastic,0,0,0);
  box(bin,'bin-dark-interior',0,0,.124,.409,.464,.022,dark);
  for (const side of [-1,1]) {
    box(bin,'moulded-side-lip',side*.265,0,.983,.028,.635,.050,plastic);
    box(bin,'moulded-end-lip',0,side*.31,.983,.53,.037,.050,plastic);
    c.cylinder(bin,'rubber-wheel',side*.231,-.244,.1,.10,.055,'x',dark);
    c.cylinder(bin,'wheel-hub',side*.262,-.244,.1,.041,.012,'x',chrome);
    box(bin,'front-foot',side*.19,.218,.066,.055,.055,.127,plastic);
    box(bin,'handle-upright',side*.208,-.322,.950,.038,.065,.125,plastic);
  }
  c.cylinder(bin,'bin-handgrip',0,-.351,1.005,.018,.44,'x',plastic);
  const lid=c.group(bin,'hinged-bin-lid',0,-.307,1.004);
  box(lid,'colour-coded-lid',0,.312,.019,.565,.657,.037,plastic);
  for(const a of [-.18,0,.18]) box(lid,'moulded-lid-rib',a,.32,.042,.029,.45,.012,plastic);
  for (const side of [-1, 1]) box(lid, 'lid-grip-mount', side*.065, .603, .057, .026, .030, .052, dark);
  c.cylinder(lid, 'garden-lid-grip', 0, .603, .082, .014, .156, 'x', dark);
  return {bin,lid};
}

function tag(object, action) {
  object.traverse(part => { part.userData.binShelterAction = action; });
}

function enclosure(c) {
  const {width, depth, frontInset, rear, baseZ, bayWidth} = binCollectionLayout;
  const rails = [], panels = [];
  for (let i = 0; i < 9; i++) {
    const z = baseZ + .066 + .13*i;
    panels.push([0,rear-.012,z,width,.022,.12]);
    for (const side of [-1,1]) panels.push([side*(width/2-.012),rear-depth/2,z,.022,depth,.12]);
  }
  c.repeated(c.root,'konstal-horizontal-steel-panels',c.panel,panels);
  for (let i=0; i<=5; i++) {
    const u = -width/2 + .018 + i*(width-.036)/5;
    for (const v of [frontInset+.026,rear-.026]) {
      const h = v<rear-.10 ? 1.208 : 1.16;
      rails.push([u,v,baseZ+h/2,.036,.036,h]);
    }
  }
  for (let i=0; i<=5; i++) {
    const u=Math.max(-width/2+.018,Math.min(width/2-.018,-width/2+i*bayWidth));
    rails.push([u,rear-depth/2,baseZ+.979,.025,depth-.045,.028]);
  }
  for (const x of binCollectionLayout.parking) {
    for (const side of [-1,1]) rails.push([x+side*.288,frontInset+.215,baseZ+.979,.064,.026,.024]);
  }
  for (const v of [frontInset+.026,rear-.026]) {
    rails.push([0,v,baseZ+(v<rear-.10?1.197:1.15),width,.038,.024]);
  }
  for (const x of [-width/2+.018,width/2-.018]) {
    rails.push([x,rear-depth/2,baseZ+.035,.036,depth,.035]);
    c.barrier('end-'+x,x,rear-depth/2,.036,depth);
  }
  c.repeated(c.root,'konstal-galvanized-tube-frame',c.steel,rails);
  c.barrier('garden-panels',0,rear-.014,width,.028);
  for (let i=1; i<5; i++) c.barrier('mullion-'+i,-width/2+i*bayWidth,frontInset+.026,.036,.036);
}

// The catalogue frame is adapted with a keyed leaf and a garden-operated hatch for each bay.
function streetDoor(c,x,index) {
  const {frontInset,baseZ} = binCollectionLayout;
  const hingeX=x-.301, leafWidth=.602;
  const door=c.group(c.root,'street-door-'+index,hingeX,frontInset,baseZ);
  const panels=Array.from({length:9},(_,i) => [leafWidth/2,-.004,.095+.13*i,leafWidth-.02,.018,.12]);
  c.repeated(door,'door-horizontal-steel-panels',c.panel,panels);
  c.repeated(door,'door-steel-frame',c.steel,[
    [.008,.002,.60,.022,.027,1.15],[leafWidth-.008,.002,.60,.022,.027,1.15],
    [leafWidth/2,.007,.038,leafWidth,.026,.022],[leafWidth/2,.007,1.164,leafWidth,.026,.022],
  ]);
  for (const z of [.22,.99]) c.cylinder(door,'door-hinge',0,-.015,z,.014,.10,'z',c.steel);
  const hardware=c.group(door,'street-lock-'+index,leafWidth-.078,-.024,.95);
  c.box(hardware,'keyed-latch-plate',0,0,0,.090,.020,.13,c.chrome);
  c.cylinder(hardware,'key-cylinder',0,-.013,-.023,.017,.014,'y',c.chrome);
  const slot=c.box(hardware,'keyway',0,-.023,-.023,.004,.004,.019,c.dark);
  const latch=c.box(door,'door-lever',leafWidth-.112,-.062,.984,.135,.027,.023,c.dark);
  c.cylinder(door,'lever-mount',leafWidth-.057,-.040,.984,.016,.045,'y',c.dark);
  tag(door,'door-'+index);
  tag(hardware,'lock-'+index);
  let locked=true, opened=false;
  c.barrier('closed-door-'+index,x,frontInset,leafWidth,.034,()=>!opened);
  c.barrier('open-door-'+index,hingeX,frontInset-leafWidth/2,.034,leafWidth,()=>opened);
  return {
    state:()=>({locked,doorOpen:opened,accessible:opened}),
    key() {
      if(opened) return false;
      locked=!locked;
      slot.rotation.y=locked?0:Math.PI/2;
      return true;
    },
    toggle(u,v) {
      if(locked) return false;
      const dx=u-hingeX, dy=v-frontInset;
      if(dx>-.28 && dy<.28 && Math.hypot(Math.max(0,dx),Math.min(0,dy))<leafWidth+.28) return false;
      opened=!opened;
      door.rotation.z=opened?-Math.PI/2:0;
      latch.rotation.y=opened?-.13:0;
      return true;
    },
  };
}

function telescopingStrut(c,parent,side) {
  const mount=new c.THREE.Vector3(side*.262,.245,-.25);
  const socket=new c.THREE.Vector3(), direction=new c.THREE.Vector3(), up=new c.THREE.Vector3(0,1,0);
  const sleeve=c.cylinder(parent,'gas-strut-sleeve',0,0,0,.011,1,'y',c.dark);
  const rod=c.cylinder(parent,'gas-strut-piston',0,0,0,.006,1,'y',c.chrome);
  return angle => {
    socket.set(side*.262,.50*Math.cos(angle),.50*Math.sin(angle)-.018);
    direction.subVectors(socket,mount);
    const length=direction.length();
    direction.normalize();
    for (const [part,offset,span] of [[sleeve,0,.23],[rod,.23,length-.23]]) {
      part.position.copy(mount).addScaledVector(direction,offset+span/2);
      part.quaternion.setFromUnitVectors(up,direction);
      part.scale.y=span;
    }
  };
}

function gardenHatch(c,x,index) {
  const {frontInset,baseZ,bayWidth,overallDepth}=binCollectionLayout;
  const hinge=c.group(c.root,'garden-hinge-'+index,x,frontInset-.03,baseZ+1.229);
  const hatch=c.group(hinge,'garden-hatch-'+index);
  const overhang=(binCollectionLayout.overallWidth-binCollectionLayout.width)/2;
  const left=index===0?-bayWidth/2-overhang:-bayWidth/2+.0025;
  const right=index===4?bayWidth/2+overhang:bayWidth/2-.0025;
  const edge=(left+right)/2, width=right-left;
  c.box(hatch,'folded-steel-cover',edge,overallDepth/2,0,width,overallDepth,.030,c.panel);
  const ribs=Array.from({length:6},(_,i)=>[edge-width/2+.05+i*(width-.10)/5,overallDepth/2,.016,.009,overallDepth-.022,.007]);
  c.repeated(hatch,'pressed-roof-seams',c.panel,ribs);
  for (const side of [-1,1]) c.box(hatch,'hatch-grip-mount',side*.058,.795,.035,.022,.023,.042,c.dark);
  c.cylinder(hatch,'garden-hatch-grip',0,.795,.053,.013,.14,'x',c.dark);
  tag(hatch,'hatch-'+index);
  const struts=[-1,1].map(side=>telescopingStrut(c,hinge,side));
  let opened=false;
  function pose() {
    hatch.rotation.x=opened?Math.PI*.37:-.056;
    struts.forEach(set=>set(hatch.rotation.x));
  }
  pose();
  return {hatch, toggle(){opened=!opened;pose();}, open:()=>opened};
}

function collection(c, x, index) {
  const {bin,lid} = binShelterWheelie(c,x,index);
  const {parkV,baseZ,roadZ,sillDepth} = binCollectionLayout;
  const outV = -.85, distance = parkV-outV, steps = Math.ceil(distance/.09);
  let progress = 0, direction = 0, lastTime = 0, lidOpen = false;
  tag(bin,'bin-'+index);
  tag(lid,'lid-'+index);

  function setLid(open) {
    lidOpen=open;
    lid.rotation.x=open?Math.PI*.37:0;
  }
  const ground = v => roadZ+(baseZ-roadZ)*Math.max(0,Math.min(1,v/sillDepth));
  const wheelOffset=.244*bin.scale.y, footOffset=.218*bin.scale.y;
  const pitchAt = v => Math.atan2(ground(v+footOffset)-ground(v-wheelOffset),footOffset+wheelOffset);
  for (let i=0; i<=steps; i++) {
    const v = parkV-distance*i/steps;
    const low = Math.max(outV,v-distance/(2*steps)), high = Math.min(parkV,v+distance/(2*steps));
    const rear = low-.37-1.10*Math.sin(pitchAt(low)), front = high+.34;
    c.barrier('bin-'+index+'-'+i,x,(rear+front)/2,.57,front-rear,
      () => Math.round(progress*steps)===i);
  }
  function update(now,u,v) {
    if (!direction) return false;
    const elapsed = Math.max(0,now-lastTime);
    lastTime = now;
    const hasWalker = Number.isFinite(u+v);
    const delta = (hasWalker ? Math.min(elapsed,100) : elapsed)/1450;
    const next = Math.max(0,Math.min(1,progress+direction*delta));
    const nextV = parkV-next*distance;
    const pitch = pitchAt(nextV), tiltMargin = Math.sin(pitch)*1.10;
    const endDistance = Math.max(0,v-nextV-.37,nextV-v-.37-tiltMargin);
    if (Math.hypot(Math.max(0,Math.abs(u-x)-.285),endDistance)<.29) return false;
    progress = next;
    bin.rotation.x = pitch;
    bin.position.set(x,nextV,ground(nextV-wheelOffset)+wheelOffset*Math.sin(pitch));
    if (direction>0 ? progress===1 : progress===0) direction=0;
    return true;
  }
  return {
    x, update,
    state: () => ({stream:binShelterBays[index][0], occupied:true, pulledOut:progress===1, moving:!!direction, lidOpen}),
    lid,
    docked:()=>progress===0 && !direction,
    liftWithHatch(open) {
      if(progress===0 && !direction) setLid(open);
    },
    toggleExposedLid() {
      if(progress!==1 || direction) return false;
      setLid(!lidOpen);
      return true;
    },
    roll() {
      if (direction || lidOpen) return false;
      direction = progress===1 ? -1 : 1;
      lastTime = performance.now();
      return true;
    },
  };
}

function binLifter(c,hatch,bin) {
  const rope=c.cylinder(c.root,'removable-bin-lid-link',0,0,0,.004,1,'y',c.chrome);
  const start=new c.THREE.Vector3(),end=new c.THREE.Vector3(),axis=new c.THREE.Vector3(0,1,0);
  return () => {
    rope.visible=bin.docked();
    if(!rope.visible) return;
    start.set(0,.73,-.020); end.set(0,.603,.082);
    hatch.localToWorld(start); bin.lid.localToWorld(end);
    c.root.worldToLocal(start); c.root.worldToLocal(end);
    rope.position.copy(start).lerp(end,.5);
    const line=end.sub(start);
    rope.scale.y=line.length();
    rope.quaternion.setFromUnitVectors(axis,line.normalize());
  };
}

function shelterStation(c,x,index) {
  const door=streetDoor(c,x,index), roof=gardenHatch(c,x,index);
  const bin=index<4?collection(c,x,index):null;
  const refreshLink=bin?binLifter(c,roof.hatch,bin):()=>{};
  refreshLink();
  return {
    x,
    state:()=>({...door.state(),hatchOpen:roof.open(),
      ...(bin?bin.state():{stream:'Rezerwa',occupied:false,pulledOut:false,moving:false,lidOpen:false})}),
    key:door.key,
    toggleExposedLid:()=>bin?.toggleExposedLid()??false,
    door(u,v){return !bin?.state().moving && door.toggle(u,v);},
    hatch(){
      if(bin?.state().moving) return false;
      roof.toggle();
      bin?.liftWithHatch(roof.open());
      refreshLink();
      return true;
    },
    roll(){
      if(!bin || !door.state().doorOpen || roof.open() || !bin.roll()) return false;
      refreshLink();
      return true;
    },
    update(now,u,v){
      if(!bin?.update(now,u,v)) return false;
      if(bin.docked()) refreshLink();
      return true;
    },
  };
}

export function addBinShelter({THREE,scene}) {
  const root = new THREE.Group(), origin = binShelterPoint(0,0);
  root.name='bin-shelter-193'; root.position.set(...origin,0); root.rotation.z=binShelterYaw; scene.add(root);
  const c = binShelterTools(THREE,root);
  enclosure(c);
  const {parking,frontInset,rear,width,bayWidth,overallWidth,baseZ} = binCollectionLayout;
  const stations=parking.map((x,i)=>shelterStation(c,x,i));
  function localEye(eye) {
    const px=(eye.x??eye[0])-origin[0], py=(eye.y??eye[1])-origin[1];
    return [px*binShelterCos+py*binShelterSin, -px*binShelterSin+py*binShelterCos, eye.z??eye[2]];
  }
  function ceilingHeight(point) {
    const [u,v]=localEye(point);
    if(Math.abs(u)>overallWidth/2 || v<frontInset-.03 || v>rear+.03) return Infinity;
    if(v<=frontInset+.055) return baseZ+1.185;
    const nearest=Math.max(0,Math.min(parking.length-1,Math.floor((u+width/2)/bayWidth)));
    const reach=v-frontInset+.03;
    if(!stations[nearest].state().hatchOpen) return baseZ+1.212-.056*reach;
    const angle=Math.PI*.37;
    return reach>binCollectionLayout.overallDepth*Math.cos(angle)?Infinity:baseZ+1.229+reach*Math.tan(angle)-.015/Math.cos(angle);
  }
  function update(eye,now=performance.now()) {
    const [u,v]=eye?localEye(eye):[Infinity,Infinity];
    return stations.map(bay=>bay.update(now,u,v)).some(Boolean);
  }
  function interact(hit,eye,overview=false) {
    const action=(hit?.object??hit)?.userData?.binShelterAction;
    if(!action || !eye) return false;
    const [u,v,z]=localEye(eye);
    if(!Number.isFinite(u+v+z) || (!overview && (z<.24 || z>2.55))) return false;
    const [kind,id]=action.split('-'), bay=stations[Number(id)];
    if(!bay) return false;
    const near=(y,d)=>overview || Math.hypot(u-bay.x,v-y)<=d;
    if(kind==='hatch') return (overview || v>=rear-.01) && near(rear,1.4) && bay.hatch();
    if(!overview && v>=frontInset) return false;
    if(kind==='lock') return near(frontInset,1.85) && bay.key();
    if(kind==='door') return near(frontInset,1.95) && bay.door(...(overview?[Infinity,Infinity]:[u,v]));
    if(kind!=='bin' && kind!=='lid') return false;
    const pulledOut=bay.state().pulledOut;
    if(!near(pulledOut?-.85:frontInset,1.95)) return false;
    return kind==='lid' && pulledOut?bay.toggleExposedLid():bay.roll();
  }
  function getState() {
    const bays=stations.map(bay=>bay.state());
    return {streetLocked:bays.every(b=>b.locked),streetDoorOpen:bays.some(b=>b.doorOpen),bays};
  }
  const pickables=[];
  root.traverse(item => {if (item.isMesh && item.userData.binShelterAction) pickables.push(item);});
  const obstacles = c.footprints.map(({id,ring,enabled}) => ({id,parcel:'bin-shelter',footprint:{coordinates:[ring]},enabled}));
  return {group:root,footprints:c.footprints,obstacles,pickables,interact,update,getState,ceilingHeight};
}
