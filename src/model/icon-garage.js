// Bicycle coordinates are in metres: X across the handlebar, Y toward the front wheel, Z up.
function iconBicycle(THREE, spec) {
 const bike=new THREE.Group();
 bike.name=spec.id;
 bike.position.set(...spec.center);
 const paint=(color,metalness=0,roughness=.58)=>new THREE.MeshStandardMaterial({color,metalness,roughness});
 const tire=paint('#2a2c2a',0,.91), chrome=paint('#b2b8b6',.67,.32), dark=paint('#333a39',.32), enamel=paint(spec.paint,.37,.31);
 const tubes=new Map();
 function tube(a,b,r,mat){
  if(!tubes.has(mat))tubes.set(mat,[]);
  tubes.get(mat).push([a,b,r]);
 }
 function ring(name,x,y,z,r,width,mat) {
  const wheel=new THREE.Mesh(new THREE.TorusGeometry(r,width,10,64),mat);
  wheel.rotation.y=Math.PI/2;wheel.position.set(x,y,z);wheel.name=name;bike.add(wheel);
 }
 function cable(points,r,mat) {
  const path=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
  bike.add(new THREE.Mesh(new THREE.TubeGeometry(path,20,r,6,false),mat));
 }
 const half=spec.wheelbase/2,axle=spec.wheelRadius,top=axle+.56;
 const rear=[0,-half,axle],front=[0,half,axle],pedal=[0,-.09,axle-.05];
 const seat=[0,-.25,top-.09],head=[0,.32,top+.005],fork=[0,.35,top-.112];
 iconBikeWheels({half,axle,tire,chrome,tube,ring});
 for(const [a,b,r] of [[pedal,seat,.024],[seat,head,.024],[fork,pedal,.032],[fork,head,.030]])tube(a,b,r,enamel);
 for(const side of [-1,1]){
  const rearAxle=[side*.045,rear[1],rear[2]];
  tube(rearAxle,seat,.014,enamel);tube(rearAxle,pedal,.015,enamel);
  tube([side*.045,front[1],front[2]],[side*.027,fork[1],fork[2]],.024,dark);
 }
 const saddle=[0,-.28,top+.075];
 tube(seat,saddle,.016,chrome);
 const cushion=new THREE.Mesh(new THREE.SphereGeometry(1,22,12),tire);
 cushion.scale.set(.085,.137,.031);cushion.position.set(...saddle);bike.add(cushion);
 tube(head,[0,.29,top+.09],.018,chrome);tube([0,.29,top+.09],[0,.36,top+.10],.017,dark);
 for(const side of [-1,1]){
  const tip=side*spec.barWidth/2;
  tube([0,.36,top+.10],[tip*.72,.34,top+.13],.012,chrome);
  tube([tip*.72,.34,top+.13],[tip-.013*side,.297,top+.14],.013,tire);
  tube([tip*.55,.35,top+.116],[tip*.87,.383,top+.08],.007,dark);
 }
 cable([[.16,.355,top+.10],[.22,.49,top-.09],[.078,.39,top-.26],[.05,half,axle+.03]],.0045,dark);
 ring('chainring',.071,pedal[1],pedal[2],.085,.008,chrome);
 ring('rear-cog',.071,rear[1],axle,.043,.008,dark);
 for(const side of [-1,1]){
  tube([.071,rear[1],axle+side*.043],[.071,pedal[1],pedal[2]+side*.085],.005,dark);
  const tip=[side*.085,pedal[1]+side*.109,pedal[2]+side*.105];
  tube([side*.074,pedal[1],pedal[2]],tip,.012,chrome);
  tube(tip,[side*.158,tip[1],tip[2]],.02,tire);
 }
 for(const [mat,segments] of tubes)iconGarageTubeInstances(THREE,bike,segments,mat);
 bike.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true;});
 return bike;
}

function iconBikeWheels({half,axle,tire,chrome,tube,ring}) {
 for(const [i,y] of [-half,half].entries()){
  ring('tyre-'+i,0,y,axle,axle-.024,.024,tire);
  ring('alloy-rim-'+i,0,y,axle,axle-.052,.010,chrome);
  tube([-.053,y,axle],[.053,y,axle],.023,chrome);
  for(let j=0;j<28;j++){
   const t=j*2*Math.PI/28,offset=j%2?.21:-.21;
   tube([j%2?.027:-.027,y+.023*Math.sin(t+offset),axle+.023*Math.cos(t+offset)],
    [0,y+(axle-.052)*Math.sin(t),axle+(axle-.052)*Math.cos(t)],.0025,chrome);
  }
 }
}

function iconGarageTubeInstances(THREE,group,segments,material) {
 const batch=new THREE.InstancedMesh(new THREE.CylinderGeometry(1,1,1,10),material,segments.length);
 const pose=new THREE.Object3D(),axis=new THREE.Vector3(0,1,0);
 for(const [i,[a,b,r]] of segments.entries()){
  const start=new THREE.Vector3(...a),dir=new THREE.Vector3(...b).sub(start);
  pose.position.copy(start).addScaledVector(dir,.5);
  pose.scale.set(r,dir.length(),r);pose.quaternion.setFromUnitVectors(axis,dir.normalize());
  pose.updateMatrix();batch.setMatrixAt(i,pose.matrix);
 }
 batch.castShadow=batch.receiveShadow=true;group.add(batch);
}

function iconGarageCabinet(context,spec) {
 if(spec.facing==='-x'){
  const {THREE}=context,[fx0,fy0,fx1,fy1]=spec.footprint;
  const sub=new THREE.Group();sub.name='garage-workbench-group';
  sub.position.set(fx0,fy1,0);sub.rotation.z=-Math.PI/2;
  context.group.add(sub);
  const wrapped={
   ...context,group:sub,
   box:(...a)=>{const m=context.box(...a);sub.add(m);return m;},
   beam:(...a)=>{const m=context.beam(...a);sub.add(m);return m;},
   obstacle:()=>{}
  };
  iconGarageCabinet(wrapped,{...spec,footprint:[0,0,fy1-fy0,fx1-fx0],facing:undefined});
  context.obstacle('garage-workbench',spec.footprint,0,spec.upperCabinetTop);
  return;
 }
 const {THREE,box,mats}=context,[x,y,ex,ey]=spec.footprint;
 const mat=(color,metalness=.3)=>new THREE.MeshStandardMaterial({color,roughness:.51,metalness});
 const lacquer=mat('#3f5857'), steel=mat('#606969',.56), light=mat('#bdc2bb',.72);
 const block=(name,b,z,h,m)=>box('garage-workbench-'+name,b,z,h,m);
 block('base',[x+.035,y+.062,ex-.035,ey],.012,.072,mats.metal);
 block('carcass',[x,y+.03,ex,ey],.084,.734,steel);
 for(let i=0;i<6;i++){
  const z=.092+i*.118;
  block('drawer-'+i,[x+.014,y+.012,x+.72,y+.035],z,.109,lacquer);
  block('drawer-pull-'+i,[x+.07,y,x+.67,y+.012],z+.079,.017,light);
 }
 for(let i=0;i<2;i++){
  const left=x+.74+(ex-x-.74)*i/2,right=x+.74+(ex-x-.74)*(i+1)/2;
  block('locker-'+i,[left+.005,y+.012,right-.005,y+.03],.094,.714,lacquer);
  block('locker-pull-'+i,[i?left+.037:right-.05,y,i?left+.05:right-.037,y+.012],.64,.115,light);
 }
 block('beech-top',[x,y,ex,ey],.818,spec.topHeight-.818,mats.oak);
 for(let i=0;i<2;i++){
  const left=x+(ex-x)*i/2,right=x+(ex-x)*(i+1)/2;
  block('upper-case-'+i,[left+.004,ey-.29,right-.004,ey],1.82,spec.upperCabinetTop-1.82,steel);
  block('upper-door-'+i,[left+.016,ey-.308,right-.016,ey-.29],1.835,.54,lacquer);
  block('upper-grip-'+i,[left+.1,ey-.325,right-.1,ey-.308],1.87,.014,light);
 }
 iconGarageToolPanel(context,spec,{steel,light},block);
 context.obstacle('garage-workbench',spec.footprint,0,spec.upperCabinetTop);
}

function iconGarageToolPanel(context,spec,{steel,light},block) {
 const {THREE,mats,beam}=context,[x,,ex,ey]=spec.footprint;
 const pegboard=steel.clone();
 pegboard.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec2 pegMeters;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\npegMeters=position.xz;');
  shader.fragmentShader='varying vec2 pegMeters;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   float radius=length(fract(pegMeters/.032+.5)-.5);
   float aa=max(fwidth(radius),.015);
   diffuseColor.rgb*=mix(.11,1.,smoothstep(.086-aa,.086+aa,radius));
  `);
 };
 block('tool-panel',[x+.04,ey-.061,ex-.04,ey-.025],1.00,.71,pegboard);
 const hooks=[];
 for(let i=0;i<5;i++){
  const px=x+.19+i*.103,h=.15+.015*i,pz=1.44;
  beam('wrench-shank-'+i,[px,ey-.095,pz-h],[px,ey-.095,pz],.009,light);
  const end=new THREE.Mesh(new THREE.TorusGeometry(.023,.008,8,16,Math.PI*1.56),light);
  end.rotation.set(Math.PI/2,0,-Math.PI*.27);end.position.set(px,ey-.095,pz+.014);
  end.castShadow=true;context.group.add(end);
  hooks.push([[px,ey-.052,pz-.030],[px,ey-.10,pz-.030],.007]);
 }
 const yellow=new THREE.MeshStandardMaterial({color:'#d28c48',roughness:.56});
 for(let i=0;i<5;i++){
  const px=ex-.22-i*.080;
  beam('driver-grip-'+i,[px,ey-.115,1.43],[px,ey-.115,1.51],.021,yellow);
  beam('driver-shaft-'+i,[px,ey-.115,1.27],[px,ey-.115,1.43],.006,light);
 }
 block('driver-rack',[ex-.60,ey-.13,ex-.14,ey-.063],1.416,.018,mats.metal);
 iconGarageTubeInstances(THREE,context.group,hooks,steel);
}

const iconV60Atlases=new WeakMap();

export function configureIconV60Textures(THREE,silver,blue) {
 for(const texture of [silver,blue]){
  texture.colorSpace=THREE.SRGBColorSpace;
 }
 iconV60Atlases.set(THREE,{silver,blue});
}

function iconV60Interpolate(x,knots) {
 if(x<=knots[0][0])return knots[0][1];
 for(let i=1;i<knots.length;i++){
  const [a,v]=knots[i-1],[b,w]=knots[i];
  if(x<=b)return v+(w-v)*(x-a)/(b-a);
 }
 return knots.at(-1)[1];
}

// Orthographic side reference in atlas pixels, pinned to both wheel centres and the bumper extremities.
const iconV60Axles=[[18,-2.389],[169,-1.510],[749,1.362],[937,2.389]];
const iconV60Y=x=>iconV60Interpolate(x,iconV60Axles);
const iconV60Z=p=>iconV60Interpolate(p,[[14,1.427],[229,.329],[296,0]]);
const iconV60SideX=y=>iconV60Interpolate(y,iconV60Axles.map(([p,m])=>[m,p]));
const iconV60SideZ=z=>iconV60Interpolate(z,[[0,296],[.329,229],[1.427,14]]);
const iconV60Uv=(x,y)=>[x/2048,1-y/2048];
const iconV60SideUV=([,y,z])=>iconV60Uv(2*iconV60SideX(y),2*iconV60SideZ(z));

function iconCarMaterials(THREE,spec) {
 const car=new THREE.Group(),atlas=iconV60Atlases.get(THREE)?.[spec.location==='garaż'?'silver':'blue'];
 const material=(color,metalness,roughness)=>new THREE.MeshStandardMaterial({color,metalness,roughness,side:THREE.DoubleSide});
 const paint=material(atlas?'#ffffff':spec.paintHex,.25,.33);
 const glass=material(atlas?'#ffffff':'#35434a',.19,.25);
 const trim=material(atlas?'#ffffff':'#25292b',.13,.37);
 const tyre=material('#222326',.02,.92),black=material('#171a1d',.12,.42);
 const chrome=material('#a9a9a8',.72,.24),mirrorPaint=material(spec.paintHex,.53,.26);
 for(const finish of [paint,glass,trim])finish.map=atlas??null;
 function mesh(geometry,finish,name) {
  const part=new THREE.Mesh(geometry,finish);
  part.name=name;part.castShadow=part.receiveShadow=true;car.add(part);return part;
 }
 function surface(rows,finish,name,project,reverse=false){
  const vertices=[],uv=[],indices=[],n=rows[0].length;
  rows.forEach((row,i)=>row.forEach((p,j)=>{
   vertices.push(...p);
   uv.push(...project(p,i,j));
   if(!i||!j)return;
   const a=i*n+j,b=a-n,c=a-n-1,d=a-1;
   indices.push(...(reverse?[a,c,b,a,d,c]:[a,b,c,a,c,d]));
  }));
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(indices);g.computeVertexNormals();return mesh(g,finish,name);
 }
 return {THREE,car,mesh,surface,paint,glass,trim,tyre,black,chrome,mirrorPaint};
}

// Each row describes the silhouette, waist, rocker and roof half-width along the side photograph.
const iconV60Sections=[
 [40,151,154,251,.811,.844],[66,133,145,258,.810,.871],[99,123,136,262,.805,.900],
 [150,113,128,262,.793,.921],[169,110,126,262,.788,.925],[235,103,115,263,.780,.917],
 [278,99,110,263,.783,.914],[300,87,108,262,.769,.914],[343,62,107,260,.742,.914],
 [390,39,105,259,.709,.916],[433,25,103,259,.680,.916],[472,18,102,258,.663,.917],
 [535,15,100,257,.655,.919],[625,15,98,257,.651,.923],[703,16,96,257,.649,.924],
 [749,17,93,255,.650,.925],[807,21,89,249,.658,.921],[833,26,87,245,.662,.915],
 [850,37,85,243,.674,.910],[872,57,89,240,.698,.907],[895,80,96,238,.726,.894],
 [910,100,109,237,.757,.871],[922,122,126,235,.783,.847],
];
const iconV60AtSide=(pixel,i)=>iconV60Interpolate(pixel,iconV60Sections.map(row=>[row[0],row[i]]));
const iconV60WheelCenters=[-1.510,1.362];

function iconV60SideSection(pixel,side) {
 const y=iconV60Y(pixel),top=iconV60Z(iconV60AtSide(pixel,1))-.010,waist=iconV60Z(iconV60AtSide(pixel,2)),w=iconV60AtSide(pixel,5);
 const lip=.373,dy=Math.min(...iconV60WheelCenters.map(axle=>Math.abs(y-axle)));
 const sill=iconV60Z(iconV60AtSide(pixel,3));
 const bottom=dy<lip?.329+Math.sqrt(Math.max(0,lip*lip-dy*dy)):sill;
 const r=iconV60AtSide(pixel,4),p=(x,z)=>[x*side,y,z];
 return [p(w-.038,bottom),p(w-.008,bottom+.014),p(w-.016,bottom+(waist-bottom)*.27),
  p(w,bottom+(waist-bottom)*.67),p(w-.016,waist-.017),p(w-.035,waist),
  p((w-.035+r)/2,(waist+top)/2+.008),p(r,top)];
}

function iconV60Body(ctx) {
 const {surface,paint,black}=ctx,stations=new Set(iconV60Sections.map(row=>row[0]));
 for(let p=40;p<922;p+=6)stations.add(p);
 for(const axle of iconV60WheelCenters){
  for(const s of [-1,1])stations.add(iconV60SideX(axle+s*.374));
  for(let i=0;i<=40;i++)stations.add(iconV60SideX(axle+.37298*Math.cos(Math.PI*i/40)));
 }
 const px=[...stations,76,226,292,895].filter(p=>p>=76&&p<=895).sort((a,b)=>a-b);
 for(const side of [-1,1]){
  const sides=px.map(u=>iconV60SideSection(u,side));
  if(side>0)surface(sides,paint,'v60-body',iconV60SideUV,true);
  else{
   const first=px.indexOf(226),last=px.indexOf(292);
   surface(sides.slice(0,first+1),paint,'v60-passenger-nose',iconV60SideUV);
   surface(sides.slice(first,last+1),paint,'v60-passenger-wing',p=>iconV60Uv(1908+2*(iconV60SideX(p[1])-226),2*iconV60SideZ(p[2])));
   surface(sides.slice(last),paint,'v60-passenger-side',iconV60SideUV);
  }
  for(const axle of iconV60WheelCenters){
   const rim=[];
   for(let i=0;i<=36;i++){
    const a=i*Math.PI/36,y=axle+.372*Math.cos(a),z=.329+.372*Math.sin(a);
    const x=Math.abs(iconV60SideSection(iconV60SideX(y),side)[0][0]);
    rim.push([[side*(x-.005),y,z],[side*(x-.159),y,z]]);
   }
   surface(rim,black,'v60-wheelhouse',()=>[0,0],side>0);
  }
 }
 const floor=[[-.70,-2.11,.25],[.70,-2.11,.25],[-.70,2.02,.29],[.70,2.02,.29]];
 surface([floor.slice(0,2),floor.slice(2)],black,'v60-undertray',()=>[0,0]);
}

// The centre of each bumper extends past its shoulders, with a tucked lower lip and a crowned bonnet.
function iconV60FaceRow(end,index,t) {
 const pixel=end<0?76:895,edge=iconV60SideSection(pixel,1)[index],k=Math.abs(t);
 const nose=end<0?[24,18,21,23,26,27,32,49]:[931,934,937,929,923,918,913,908];
 return [edge[0]*t,iconV60Y(nose[index])+(edge[1]-iconV60Y(nose[index]))*(1-Math.sqrt(Math.max(0,1-k*k))),
   edge[2]+(1-k*k)*[.01,.012,.018,.023,.019,.016,.018,.019][index]];
}

function iconV60CapUV(end,row,t) {
 const heights=end<0?[0,.026,.255,.62,.89,.92,.966,1]:[0,.019,.182,.453,.651,.665,.711,.742,.774,.807,.843,.873,.904,.935,.966,1];
 const lo=Math.min(heights.length-2,Math.floor(row));
 const height=heights[lo]+(heights[lo+1]-heights[lo])*(row-lo);
 return iconV60Uv((end<0?410:1224)+.5+(t+1)*402,1352.5+659*(1-height));
}

function iconV60Faces(ctx) {
 for(const end of [-1,1]){
  const t=j=>Math.sin((j/24-1)*Math.PI/2);
  const rows=Array.from({length:8},(_,i)=>Array.from({length:49},(_,j)=>iconV60FaceRow(end,i,t(j))));
  ctx.surface(rows,ctx.paint,end<0?'v60-grille':'v60-tailgate',(_,i,j)=>iconV60CapUV(end,i,t(j)),end<0);
 }
}

const iconV60RoofPhoto=[
 [40,637,134],[85,602,153],[169,535,161],[278,430,155],[390,321,121],
 [467,274,106],[540,228,103],[749,82,91],[827,35,85],[853,18,80],
];
function iconV60Deck(ctx) {
 const strips=[
  ['v60-bonnet',76,278,ctx.paint,'roof'],['v60-windscreen',278,460,ctx.glass,'roof'],
  ['v60-estate-roof',460,836,ctx.paint,'roof'],['v60-tailgate-spoiler',836,852,ctx.paint,'rear'],
  ['v60-tailgate-glass',852,895,ctx.glass,'rear']
 ];
 for(const [name,start,end,finish,face] of strips){
  const rows=[],uv=[];
  const count=Math.ceil((end-start)/6);
  for(let i=0;i<=count;i++){
   const pixel=start+(end-start)*i/count,p=iconV60SideSection(pixel,1).at(-1),py=iconV60Interpolate(pixel,iconV60RoofPhoto.map(v=>[v[0],v[1]]));
   const span=iconV60Interpolate(pixel,iconV60RoofPhoto.map(v=>[v[0],v[2]])),row=[],rowUV=[];
   for(let j=0;j<=32;j++){
    const t=j/16-1;
    const crown=(pixel<278?.019:pixel<430?.035:.011)*(1-t*t);
    let point=[t*p[0],p[1],p[2]+crown];
    if(name==='v60-bonnet'){
     const nose=iconV60FaceRow(-1,7,t),base=iconV60Y(76);
     point[1]+=(nose[1]-base)*Math.max(0,(169-pixel)/(169-76));
    }
    if(face==='rear'){
     const back=iconV60FaceRow(1,7,t);
     point[1]+=(back[1]-iconV60Y(895))*Math.max(0,(pixel-852)/(895-852));
    }
    row.push(point);rowUV.push(face==='roof'?iconV60Uv(194+t*span,1350+py):iconV60CapUV(1,7+(895-pixel)*8/59,t));
   }
   rows.push(row);uv.push(rowUV);
  }
  ctx.surface(rows,finish,name,(_,i,j)=>uv[i][j],true);
 }
}

function iconCarAlloys({THREE,mesh,surface,tyre,trim,black,chrome}) {
 for(const y of iconV60WheelCenters)for(const side of [-1,1]){
  const wheelX=side*.802,r=.329;
  const tire=mesh(new THREE.CylinderGeometry(r,r,.194,64,1,true),tyre,'v60-tyre');
  tire.rotation.z=Math.PI/2;tire.position.set(wheelX,y,r);
  const x=side*.899;
  const profile=[[0,.001],[.048,.002],[.105,-.010],[.189,-.009],[.224,.001],[.239,.004],[.253,.003],[.286,.009],[.309,.008],[.326,0],[r,-.013]];
  const rows=[],uv=[];
  for(const [radius,depth] of profile){
   const ring=[],tex=[];
   for(let i=0;i<=64;i++){
    const a=2*Math.PI*i/64,dy=radius*Math.cos(a),dz=radius*Math.sin(a);
    ring.push([x+side*depth,y+dy,r+dz]);
    tex.push(iconV60Uv(2*(169+dy*193),2*(229-dz*193)));
   }
   rows.push(ring);uv.push(tex);
  }
  surface(rows,trim,'v60-diamond-cut-wheel',(_,i,j)=>uv[i][j],side>0);
  const inner=mesh(new THREE.CylinderGeometry(.309,.309,.008,48),black,'v60-inner-wheel');
  inner.rotation.z=Math.PI/2;inner.position.set(side*.705,y,r);
  for(const offset of [-.045,.014,.065]){
   const groove=mesh(new THREE.TorusGeometry(.3277,.0010,4,64),black,'v60-tyre-groove');
   groove.rotation.y=Math.PI/2;groove.position.set(wheelX+offset,y,r);
  }
 }
}

function iconV60Accessories({THREE,mesh,black,chrome,mirrorPaint}) {
 const oval=(name,center,radii,finish)=>{
  const o=mesh(new THREE.SphereGeometry(1,28,12),finish,name);
  o.scale.set(...radii);o.position.set(...center);return o;
 };
 for(const side of [-1,1]){
  const px=(a,b,c)=>[side*a,b,c];
  oval('v60-mirror-stalk',px(.887,-.574,.945),[.085,.054,.042],black);
  oval('v60-mirror-rim',px(.935,-.57,.975),[.084,.109,.047],black);
  oval('v60-mirror',px(.935,-.58,.994),[.085,.106,.051],mirrorPaint);
  oval('v60-mirror-insert',px(.935,-.500,.988),[.071,.042,.049],chrome);
  const path=[];
  for(const [pixel,z] of [[455,1.356],[480,1.385],[565,1.401],[711,1.397],[803,1.375],[826,1.355]])
   path.push(new THREE.Vector3(side*.637,iconV60Y(pixel),z));
  mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path),28,.010,8),chrome,'v60-roof-rail');
 }
 oval('v60-roof-aerial',[0,iconV60Y(766),1.393],[.028,.080,.034],mirrorPaint);
}

function iconV60Model(THREE,spec,mirrorPlan) {
 const ctx=iconCarMaterials(THREE,spec);
 iconV60Body(ctx);iconV60Faces(ctx);iconV60Deck(ctx);iconCarAlloys(ctx);iconV60Accessories(ctx);
 ctx.car.name=spec.id;ctx.car.userData={...spec,kind:'garage-vehicle'};
 if(mirrorPlan)ctx.car.scale.x=-1;
 return ctx.car;
}

export function addIconGarage(context) {
 const {THREE,group,box,beam,obstacle,mats,data}=context,spec=data.garageFitout;
 iconGarageCabinet(context,spec.workbench);
 for(const vehicle of spec.vehicles){
  const car=iconV60Model(THREE,vehicle,group.matrix.determinant()<0);
  car.position.set(...vehicle.center);car.rotation.z=vehicle.headingDeg*Math.PI/180;group.add(car);
 }
 for(const bike of spec.bikes){
  group.add(iconBicycle(THREE,bike));
  const [cx,cy,z]=bike.center;
  for(const dy of [-.16,.025]){
   beam(bike.id+'-hook-'+dy,[.475,cy+dy,z+.83],[cx+.035,cy+dy,z+.83],.013,mats.metal);
   beam(bike.id+'-peg-'+dy,[cx+.035,cy+dy,z+.83],[cx+.035,cy+dy,z+.92],.013,mats.dark);
  }
  const halfX=bike.barWidth/2,halfY=bike.wheelbase/2+bike.wheelRadius;
  obstacle(bike.id,[cx-halfX,cy-halfY,cx+halfX,cy+halfY],z,z+bike.wheelRadius+1.0);
 }
 for(const x of [1.85,4.95]){
  box('garage-linear-'+x,[x-.035,2.14,x+.035,3.26],2.761,.033,mats.lamp);
  const light=new THREE.PointLight('#fff5dd',15,6,2);light.position.set(x,2.70,2.63);group.add(light);
 }
}
