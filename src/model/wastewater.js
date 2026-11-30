// World XY is site easting/northing. Icon plan X runs along the front boundary.
export const wastewater193 = {
  tankCenter: [-6.8010059619077,20.26814815999864], tankPlanCenter: [15.60,-1.99], angleDeg: 46.4688007196226,
  tankDiameter: 1.995, tankHeight: 2.66, serviceMargin: 1.015, inletInvert: -.950, outletInvert: -1.035, residents: 5, capacityPE: 6, capacityM3Day: 1.2,
  rows: 2, modulesPerRow: 5, moduleLength: 1.20, moduleWidth: .50, moduleHeight: .36,
  clearBetweenRows: 1, endCapDepth: .043, fieldCenter: [-5.10,.41], fieldAngleDeg: -90,
  distributor: [0,3.55], chamberDrop: .045, outletSlope: .01, inletSlope: .02, fieldBase: -1.35,
  status: 'Wariant warunkowy. Do potwierdzenia możliwość przyłączenia do kanalizacji i warunki gruntowo-wodne.'
};

function wastewaterXY([x,y], [cx,cy], degrees) {
  const a = degrees*Math.PI/180, c = Math.cos(a), s = Math.sin(a);
  return [cx+x*c-y*s,cy+x*s+y*c];
}

function wastewaterFieldPoint(point) {
  return wastewaterXY(point,wastewater193.fieldCenter,wastewater193.fieldAngleDeg);
}

const wastewaterCoverShoulder193={radiusFactor:.76,height:.245,rimFactor:1.003};
const wastewaterRunLength = wastewater193.moduleLength*wastewater193.modulesPerRow;
const wastewaterRowOffsets = Array.from({length:wastewater193.rows},(_,i)=>
  (i-(wastewater193.rows-1)/2)*(wastewater193.moduleWidth+wastewater193.clearBetweenRows));
// Separate sealed air lines cross below the driveway and rise in the corner planting bed.
const ventCapY193=-wastewaterRunLength/2-wastewater193.endCapDepth;
const ventRoutes193=[
  [[wastewaterRowOffsets[0],ventCapY193],[-.75,-10.80],[1.94,-13.49]],
  [[wastewaterRowOffsets[1],ventCapY193],[.75,-11.75],[3.15,-14.15]]
];
const ventEnds193=ventRoutes193.map(route=>route.at(-1));
const ventServiceRadius193=.38;
const wastewaterDistributor = wastewaterFieldPoint(wastewater193.distributor);

function wastewaterTankLocal193([x,y]) {
  const [cx,cy]=wastewater193.tankPlanCenter;
  return [x-cx,cy-y];
}

// One metre of clear lawn leads along the fence, then turns towards the lid from the parcel corner.
function wastewaterApproach193() {
  return [[1.393,-4.12],[1.93,-3.583],[1.93,1.236],[.995,.293],[.285,.997],[2.075,2.802],
    [2.93,2.45],[2.93,-3.79],[2.784,-4.144],[1.954,-4.974],[1.60,-5.12],[-2.90,-5.12],[-2.90,-4.12]];
}

function wastewaterLidPlanters193(world) {
  const bearings=[...Array.from({length:14},(_,i)=>-161+i*13.15),...Array.from({length:5},(_,i)=>81+i*13.25)];
  const screen=bearings.map((angle,i)=>[angle,1.58+.035*Math.sin(i*2.4),.35+.025*Math.cos(i*1.7),1.45+.18*Math.sin(i*1.9)]);
  // Narrower portable specimens flank the distributor while keeping the hatch itself uncovered.
  screen.push([145,1.72,.276,1.25],[152,1.85,.157,1.02],[179,1.84,.162,1.05],[186,1.71,.262,1.27]);
  return screen.map(([degrees,distance,radius,height])=>{
    const a=degrees*Math.PI/180;
    return {center:world([distance*Math.cos(a),distance*Math.sin(a)]),radius,height};
  });
}

export function wastewaterFieldLawns193() {
  const strips=[[1.88,.05,3.55,3.55],[4.62,3.90,5.76,5.54]];
  return strips.map(([x0,y0,x1,y1])=>[[x0,y0],[x1,y0],[x1,y1],[x0,y1]]
    .map(wastewaterFieldPoint).map(p=>wastewaterXY(p,wastewater193.tankCenter,wastewater193.angleDeg)));
}

export function wastewaterServiceAccess193() {
  const world = p=>wastewaterXY(p,wastewater193.tankCenter,wastewater193.angleDeg);
  const circle = (center,r)=>Array.from({length:40},(_,i)=>{
    const a = 2*Math.PI*i/40;
    return [center[0]+r*Math.cos(a),center[1]+r*Math.sin(a)];
  });
  const fieldOutline=margin=>{
    const w=Math.max(...wastewaterRowOffsets)+wastewater193.moduleWidth/2+margin;
    const l=wastewaterRunLength/2+wastewater193.endCapDepth+margin;
    return [[-w,-l],[w,-l],[w,l],[-w,l]].map(wastewaterFieldPoint).map(world);
  };
  const lidPlanters=wastewaterLidPlanters193(world);
  const radius=wastewater193.tankDiameter/2;
  return [
    {id:'tank',lidPlanters,ring:circle([0,0],radius+wastewater193.serviceMargin).map(world),plantingRing:circle([0,0],radius+1.53).map(world),footprint:circle([0,0],radius).map(world)},
    {id:'distributor',ring:circle(wastewaterDistributor,.75).map(world)},
    {id:'field',ring:fieldOutline(.80),footprint:fieldOutline(0)},
    ...ventEnds193.map((p,i)=>({id:'vent-'+(i+1),ring:circle(wastewaterFieldPoint(p),ventServiceRadius193).map(world)})),
    {id:'approach',ring:wastewaterApproach193().map(world)}
  ];
}

function wastewaterGravityPipe(points,startInvert,slope) {
  let z=startInvert;
  return points.map(([x,y],i)=>{
    if(i)z-=slope*Math.hypot(x-points[i-1][0],y-points[i-1][1]);
    return [x,y,z+.055];
  });
}

function wastewaterInlet() {
  const fromHouse=[[8.74235626,4.70878006],[8.74235626,3.60],[13.35235626,3.60],
    [15.60,1.35235626],[15.60,-1.01]].map(wastewaterTankLocal193);
  return wastewaterGravityPipe(fromHouse.reverse(),wastewater193.inletInvert,-wastewater193.inletSlope).reverse();
}

function wastewaterOutlet() {
  const route=[[15.60,-2.97],[15.60,-3.31],[15.25,-3.66],[14.95,-3.66],
    [14.05,-2.76]].map(wastewaterTankLocal193);
  return wastewaterGravityPipe([...route,wastewaterDistributor],
    wastewater193.outletInvert,wastewater193.outletSlope);
}

function wastewaterFieldGroup(THREE,parent) {
  const field = new THREE.Group();
  field.name = 'wastewater-tunnel-field';
  field.position.set(...wastewater193.fieldCenter,0);
  field.rotation.z = wastewater193.fieldAngleDeg*Math.PI/180;
  parent.add(field);
  return field;
}

function wastewaterDrawing(THREE, group) {
  const materials = new Map();
  function part(name, geometry, position, color, order, opacity = 1) {
    const key = color + ':' + opacity;
    if (!materials.has(key)) materials.set(key, new THREE.MeshBasicMaterial({
      color, transparent: true, opacity, depthTest: false, depthWrite: false, side: THREE.DoubleSide
    }));
    const mesh = new THREE.Mesh(geometry,materials.get(key));
    mesh.name = name;
    mesh.position.set(...position);
    mesh.renderOrder = 200 + order;
    mesh.raycast = () => {};
    group.add(mesh);
    return mesh;
  }
  function pipe(name, from, to, radius, color, order) {
    const start = new THREE.Vector3(...from), end = new THREE.Vector3(...to);
    const axis = end.clone().sub(start);
    const geom = new THREE.CylinderGeometry(radius,radius,axis.length(),12);
    const mesh = part(name,geom,start.lerp(end,.5).toArray(),color,order);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),axis.normalize());
  }
  function ring(name,x,y,z,radius,color,order) {
    part(name,new THREE.TorusGeometry(radius,.018,6,64),[x,y,z],color,order);
  }
  return {part,pipe,ring};
}

function wastewaterTank(THREE, {part,pipe,ring}) {
  const r = wastewater193.tankDiameter / 2, bottom = wastewater193.inletInvert-1.40;
  const water = wastewater193.outletInvert;
  const floor = part('biodisc-base',new THREE.CircleGeometry(r,64),[0,0,bottom],'#163f4b',1);
  floor.userData.dimensionM = wastewater193.tankDiameter;
  const shellHeight=.095-bottom;
  const shell = new THREE.CylinderGeometry(r,r*.94,shellHeight,64,1,true,-Math.PI*.38,Math.PI*1.38);
  part('biodisc-cutaway-shell',shell,[0,0,bottom+shellHeight/2],'#256775',2,.54).rotation.x = Math.PI/2;
  part('biodisc-liquid-surface',new THREE.CircleGeometry(r*.94,64),[0,0,water],'#52989b',3,.7);
  for (const [stage,start] of [[1,-.65],[2,.055]]) {
    for (let i=0;i<10;i++) {
      const x = start+i*.064;
      const disc = part('biodisc-rotor-'+stage+'-'+i,new THREE.CylinderGeometry(.40,.40,.036,32),
        [x,0,water+.09],i%2?'#8cd7c0':'#316f69',4);
      disc.rotation.z = Math.PI/2;
    }
  }
  pipe('biodisc-shaft',[-.85,0,water+.09],[.85,0,water+.09],.046,'#d7e5c8',5);
  // Dry gearmotor under the lid, with the transmission aligned to the existing rotor shaft.
  part('biodisc-drive-motor',new THREE.BoxGeometry(.23,.21,.19),[.79,0,-.18],'#7d847b',5);
  part('biodisc-drive-transmission',new THREE.BoxGeometry(.066,.09,water*-1-.20),[.82,0,(water+.09-.22)/2],'#57706d',5);
  part('biodisc-drive-gland',new THREE.BoxGeometry(.044,.031,.043),[.79,-.115,-.16],'#c3b786',5);
  for (const x of [-.76,0,.76]) {
    part('biodisc-baffle',new THREE.BoxGeometry(.035,2*Math.sqrt(r*r-x*x)*.91,.96),
      [x,0,bottom+.66],'#7ba0a2',3,.56);
  }
  pipe('biodisc-inlet-socket',[0,-.98,wastewater193.inletInvert+.055],[0,-.91,wastewater193.inletInvert+.055],.062,'#d58d63',4);
  pipe('biodisc-outlet-socket',[0,.91,water+.055],[0,.98,water+.055],.062,'#53b5aa',4);
  ring('biodisc-cover-rim',0,0,.095,r,'#98ead2',6);
  ring('biodisc-service-cover-outline',0,0,wastewaterCoverShoulder193.height,r*wastewaterCoverShoulder193.radiusFactor,'#69aa98',6);
}

function wastewaterTunnels(THREE,{part,pipe}) {
  const {modulesPerRow,moduleLength:l,moduleWidth:w,moduleHeight:h,endCapDepth,fieldBase:base} = wastewater193;
  const run = wastewaterRunLength;
  const arch = new THREE.Shape();
  arch.moveTo(-w/2,0);
  arch.bezierCurveTo(-w/2,h*1.33,w/2,h*1.33,w/2,0);
  arch.closePath();
  function archSection(length) {
    const geometry = new THREE.ExtrudeGeometry(arch,{depth:length,bevelEnabled:false,curveSegments:14});
    geometry.rotateX(Math.PI/2);
    return geometry;
  }
  const tunnel = archSection(l-.014), rim = archSection(.025);
  for (const [row,x] of wastewaterRowOffsets.entries()) {
    const id = 'drain-row-'+(row+1);
    const gravel = new THREE.BoxGeometry(w+.10,run+.10,.11);
    part(id+'-gravel',gravel,[x,0,base-.055],'#c1a576',1,.86);
    for (let i=0;i<modulesPerRow;i++) {
      const end = run/2-i*l;
      part(id+'-tunnel-'+(i+1),tunnel,[x,end,base],'#b97838',3);
      for (let j=0;j<4;j++) part(id+'-rib',rim,[x,end-.07-j*.29,base+.009],'#edc585',4);
    }
    const cap = archSection(endCapDepth);
    for(const [end,y] of [['inlet',run/2+endCapDepth],['end',-run/2]]) {
      part(id+'-'+end+'-cap',cap,[x,y,base],'#82512e',4);
    }
    const vent=wastewaterGravityPipe(ventRoutes193[row],base+h-.15,-.01);
    for(let i=1;i<vent.length;i++)pipe(id+'-vent-link-'+i,vent[i-1],vent[i],.055,'#e8cc9e',5);
    pipe(id+'-vent',vent.at(-1),[...ventEnds193[row],0],.055,'#e8cc9e',5);
  }
}

export function createWastewaterInstallation(THREE) {
  const group = new THREE.Group();
  group.name = 'installations-wastewater-193';
  group.position.set(...wastewater193.tankCenter,0);
  group.rotation.z = wastewater193.angleDeg*Math.PI/180;
  group.visible = false;
  group.userData = {kind:'wastewater-concept',parcel:'193',...wastewater193};
  const draw = wastewaterDrawing(THREE,group);
  wastewaterTank(THREE,draw);
  const fieldDraw = wastewaterDrawing(THREE,wastewaterFieldGroup(THREE,group));
  wastewaterTunnels(THREE,fieldDraw);
  function pipeRun(name,points,color) {
    for (let i=1;i<points.length;i++) draw.pipe(name+'-'+i,points[i-1],points[i],.055,color,4);
  }
  pipeRun('building-inlet',wastewaterInlet(),'#d58d63');
  const outlet = wastewaterOutlet();
  pipeRun('clarified-outlet',outlet,'#53b5aa');
  const radius=.055, [offset,y]=wastewater193.distributor, invert=outlet.at(-1)[2]-radius;
  fieldDraw.pipe('distribution-chamber',[offset,y,invert-.18],[offset,y,.04],.20,'#346d70',5);
  fieldDraw.ring('distributor-cover',offset,y,.095,.20,'#9ed5bf',6);
  const inletY = wastewaterRunLength/2+wastewater193.endCapDepth;
  const feed=wastewaterGravityPipe([[offset,y],[offset,y-.18]],invert-wastewater193.chamberDrop,.02);
  for(let i=1;i<feed.length;i++)fieldDraw.pipe('distribution-feed-'+i,feed[i-1],feed[i],radius,'#70c9b3',4);
  for(const [index,x] of wastewaterRowOffsets.entries()) {
    const [,splitY,splitZ]=feed.at(-1), bend=.14, side=Math.sign(x);
    const branch=wastewaterGravityPipe([[0,splitY],[side*bend,splitY-bend],[x-side*bend,splitY-bend],
      [x,splitY-2*bend],[x,inletY]],splitZ-radius,.02);
    for(let i=1;i<branch.length;i++)fieldDraw.pipe('distribution-branch-'+index+'-'+i,branch[i-1],branch[i],radius,'#70c9b3',4);
  }
  return group;
}

function wastewaterMulchSurfaces(THREE,tank,field,material) {
  const z=.084;
  function hole(shape,x,y,radius){
    const cut=new THREE.Path();
    cut.absarc(x,y,radius,0,Math.PI*2,true);
    shape.holes.push(cut);
  }
  function place(parent,shape,id){
    const mesh=new THREE.Mesh(new THREE.ShapeGeometry(shape,40),material);
    mesh.name='wastewater-mulch-'+id;
    mesh.position.z=z;mesh.receiveShadow=true;parent.add(mesh);
  }
  function pad(parent,id,x,y,outer,inner) {
    const shape=new THREE.Shape();
    shape.absarc(x,y,outer,0,Math.PI*2,false);
    hole(shape,x,y,inner);
    place(parent,shape,id);
  }
  const r=wastewater193.tankDiameter/2;
  const soil=new THREE.Shape();
  soil.absarc(0,0,r+wastewater193.serviceMargin+.035,0,Math.PI*2,false);
  hole(soil,0,0,r-.006);
  hole(soil,...wastewaterDistributor,.214);
  place(tank,soil,'biodisc');
  for(const [i,[x,y]] of ventEnds193.entries())pad(field,'vent-'+i,x,y,ventServiceRadius193+.015,.051);
}

export function createWastewaterSurface(THREE,plantingMaterial) {
  const group = new THREE.Group();
  group.name = 'wastewater-surface-193';
  group.position.set(...wastewater193.tankCenter,0);
  group.rotation.z = wastewater193.angleDeg*Math.PI/180;
  const plastic = new THREE.MeshStandardMaterial({color:'#35432d',roughness:.90});
  const trim = new THREE.MeshStandardMaterial({color:'#39453c',roughness:.8});
  function turned(name,x,y,profile,material,parent=group) {
    const points = profile.map(([radius,z])=>new THREE.Vector2(radius,z));
    const part = new THREE.Mesh(new THREE.LatheGeometry(points,48),material);
    part.name=name;part.rotation.x=Math.PI/2;part.position.set(x,y,0);
    part.castShadow=true;part.receiveShadow=true;parent.add(part);
  }
  const r=wastewater193.tankDiameter/2;
  turned('biodisc-service-lid',0,0,[[r,0],[r,.09],[r*.96,.12],[r*wastewaterCoverShoulder193.radiusFactor,wastewaterCoverShoulder193.height],[r*.3,.30],[.001,.31]],plastic);
  turned('biodisc-lid-seam',0,0,[[r*.988,.086],[r*wastewaterCoverShoulder193.rimFactor,.09],[r*wastewaterCoverShoulder193.rimFactor,.106],[r*.98,.11]],trim);
  const field=wastewaterFieldGroup(THREE,group);
  const mulch=plantingMaterial??new THREE.MeshStandardMaterial({color:'#685847',roughness:.99});
  wastewaterMulchSurfaces(THREE,group,field,mulch);
  turned('distributor-hatch',...wastewater193.distributor,[[.22,0],[.22,.095],[.20,.11],[.001,.11]],trim,field);
  for(const [row,[x,wastewaterVentY]] of ventEnds193.entries()){
    turned('tunnel-vent-'+row,x,wastewaterVentY,[[.055,0],[.055,.36],[.047,.37]],plastic,field);
    for(let i=0;i<3;i++){
      const a=i*2*Math.PI/3;
      turned('vent-cowl-stay',x+.045*Math.cos(a),wastewaterVentY+.045*Math.sin(a),
        [[.005,.36],[.005,.404]],trim,field);
    }
    turned('vent-cowl-'+row,x,wastewaterVentY,[[.043,.399],[.085,.401],[.085,.415],[.032,.438],[.001,.438]],trim,field);
  }
  return group;
}
