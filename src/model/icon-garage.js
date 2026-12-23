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
 const {THREE}=context,[x,y,ex,ey]=spec.footprint,side=spec.facing==='-x';
 const group=new THREE.Group(),id=spec.topHeight?'garage-workbench':'garage-side-cabinets';
 group.name=id+'-group';
 group.position.set(x,side?ey:y,0);
 if(side)group.rotation.z=-Math.PI/2;
 context.group.add(group);
 const footprint=side?[0,0,ey-y,ex-x]:[0,0,ex-x,ey-y];
 const block=(name,...args)=>group.add(context.box(id+'-'+name,...args));
 const beam=(...args)=>group.add(context.beam(...args));
 const mat=(color,metalness=.3)=>new THREE.MeshStandardMaterial({color,roughness:.51,metalness});
 const lacquer=mat('#3f5857'), steel=mat('#606969',.56), light=mat('#bdc2bb',.72);
 const modules=spec.modules??1,local={...spec,footprint,modules,moduleWidth:footprint[2]/modules};
 const finishes={steel,light,lacquer};
 if(spec.topHeight){
  iconGarageBase(local,block,context.mats,finishes);
  iconGarageToolPanel({...context,group,beam},local,finishes,block);
  context.obstacle(id,spec.footprint,0,spec.topHeight);
 }
 if(spec.upperCabinetTop){
  iconGarageUpperCabinets(local,block,finishes);
  context.obstacle(id+'-upper',side?[ex-.325,y,ex,ey]:[x,ey-.325,ex,ey],1.82,spec.upperCabinetTop);
 }
}

function iconGarageBase(spec,block,mats,{steel,light,lacquer}) {
 const {footprint:[x,y,ex,ey],modules,moduleWidth}=spec;
 block('base',[x+.035,y+.062,ex-.035,ey],.012,.072,mats.metal);
 block('carcass',[x,y+.03,ex,ey],.084,.734,steel);
 for(let bay=0;bay<modules;bay++){
  const start=x+bay*moduleWidth;
  for(let i=0;i<6;i++){
   const z=.092+i*.118,index=bay*6+i;
   block('drawer-'+index,[start+.014,y+.012,start+.72,y+.035],z,.109,lacquer);
   block('drawer-pull-'+index,[start+.07,y,start+.67,y+.012],z+.079,.017,light);
  }
  for(let i=0;i<2;i++){
   const left=start+.74+(moduleWidth-.74)*i/2,right=start+.74+(moduleWidth-.74)*(i+1)/2,index=bay*2+i;
   block('locker-'+index,[left+.005,y+.012,right-.005,y+.03],.094,.714,lacquer);
   block('locker-pull-'+index,[i?left+.037:right-.05,y,i?left+.05:right-.037,y+.012],.64,.115,light);
  }
 }
 block('beech-top',[x,y,ex,ey],.818,spec.topHeight-.818,mats.oak);
}

function iconGarageUpperCabinets(spec,block,{steel,light,lacquer}) {
 const {modules,moduleWidth,footprint:[,,,ey]}=spec;
 for(let i=0;i<modules*2;i++){
  const left=moduleWidth*i/2,right=moduleWidth*(i+1)/2;
  block('upper-case-'+i,[left+.004,ey-.29,right-.004,ey],1.82,spec.upperCabinetTop-1.82,steel);
  block('upper-door-'+i,[left+.016,ey-.308,right-.016,ey-.29],1.835,.54,lacquer);
  block('upper-grip-'+i,[left+.1,ey-.325,right-.1,ey-.308],1.87,.014,light);
 }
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

function iconGardenToolFrame(THREE,group) {
 const segments=new Map();
 function rod(a,b,r,material) {
  if(!segments.has(material))segments.set(material,[]);
  segments.get(material).push([a,b,r]);
 }
 function mesh(name,geometry,mat,x=0,y=0,z=0){
  const part=new THREE.Mesh(geometry,mat);part.name=name;part.position.set(x,y,z);
  part.castShadow=part.receiveShadow=true;group.add(part);return part;
 }
 function oval(name,scale,mat,x,y,z){
  const part=mesh(name,new THREE.SphereGeometry(1,24,16),mat,x,y,z);
  part.scale.set(...scale);return part;
 }
 function flush(){
  for(const [material,lines] of segments)iconGarageTubeInstances(THREE,group,lines,material);
 }
 return {THREE,rod,mesh,oval,flush};
}

function iconGardenShovel({THREE,mesh,rod},p,scoop){
 const rows=scoop?[[.38,.094],[.395,.136],[.455,.151],[.660,.146],[.720,.103],[.735,.032]]:
  [[.39,.002],[.447,.086],[.496,.111],[.673,.115],[.703,.098],[.703,.029]];
 const vertices=[],indices=[];
 for(const [i,[z,half]] of rows.entries()){
  for(let j=0;j<=12;j++){
   const t=j/6-1;
   vertices.push(t*half,-.033-(scoop?.062:.023)*t*t,z);
   if(i&&j){const k=i*13+j;indices.push(k-14,k-1,k,k-14,k,k-13);}
  }
 }
 const shell=new THREE.BufferGeometry();shell.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
 shell.setIndex(indices);shell.computeVertexNormals();mesh(scoop?'cupped-square-scoop':'pointed-spade-blade',shell,p.steel);
 rod([0,-.038,.55],[0,0,.81],.024,p.steel);
 const grip=scoop?1.64:1.55;
 rod([0,0,.795],[0,0,grip-.12],.017,p.wood);
 for(const side of [-1,1])rod([0,0,grip-.14],[side*.062,0,grip-.018],.013,p.dark);
 rod([-.063,0,grip-.018],[.063,0,grip-.018],.018,p.dark);
 if(!scoop)for(const side of [-1,1])rod([side*.034,-.034,.705],[side*.106,-.052,.705],.010,p.steel);
}

function iconGarageRake(frame,p,tool){
 const fan=tool.id==='leaf-rake',socket=fan?.89:.52;
 const orient=([x,y,z])=>[x,y,tool.headUp?2.35-z:z];
 const rod=(a,b,r,m)=>frame.rod(orient(a),orient(b),r,m);
 rod([0,0,socket],[0,0,fan?1.96:1.91],.016,p.wood);
 rod([0,0,socket-.057],[0,0,socket+.054],.020,p.steel);
 if(fan){
  for(let i=-11;i<=11;i++){
   const t=i/11,tip=[t*.227,-.044,.382+.07*t*t];
   rod([t*.014,0,.864],tip,.0035,p.spring);
   rod(tip,[tip[0]*1.009,-.071,tip[2]-.033],.0035,p.spring);
  }
  rod([-.127,-.024,.613],[.127,-.024,.613],.006,p.spring);
 }else{
  for(const side of [-1,1])rod([0,0,.492],[side*.164,-.006,.422],.009,p.steel);
  rod([-.199,-.006,.420],[.199,-.006,.420],.011,p.steel);
  for(let i=-7;i<=7;i++){
   const x=i*.027;
   rod([x,-.006,.421],[x,-.038,.366],.0065,p.steel);
   rod([x,-.038,.366],[x,-.061,.355],.0055,p.steel);
  }
 }
}

function iconGarageTrimmer({THREE,rod,mesh,oval},p){
 rod([0,0,.505],[0,0,1.67],.0145,p.alloy);
 rod([0,0,.905],[0,0,1.012],.022,p.dark);
 oval('angled-drive-head',[.065,.048,.083],p.green,0,-.002,.498);
 const guard=new THREE.Shape();
 guard.absarc(0,0,.164,Math.PI*.98,Math.PI*2.02,false);
 guard.absarc(0,0,.087,Math.PI*2.02,Math.PI*.98,true);guard.closePath();
 mesh('semicircular-cutting-guard',new THREE.ExtrudeGeometry(guard,{depth:.024,bevelEnabled:false,curveSegments:26}),p.dark,0,.03,.407);
 const spool=mesh('line-spool',new THREE.CylinderGeometry(.055,.042,.062,28),p.dark,0,0,.392);
 spool.rotation.x=Math.PI/2;
 rod([-.142,-.010,.369],[.142,.010,.369],.0025,p.orange);
 rod([0,0,1.19],[0,-.039,1.25],.022,p.dark);
 for(const side of [-1,1])rod([0,-.039,1.25],[side*.076,-.073,1.31],.012,p.dark);
 rod([-.076,-.073,1.31],[.076,-.073,1.31],.016,p.dark);
 oval('trigger-housing',[.047,.047,.079],p.green,0,0,1.686);
 rod([0,0,1.706],[.102,0,1.813],.028,p.dark);
 rod([.012,0,1.669],[.107,0,1.752],.009,p.green);
 rod([.107,0,1.752],[.110,0,1.801],.009,p.green);
 oval('battery-shoe',[.067,.049,.043],p.green,.115,0,1.82);
 mesh('slide-in-battery',new THREE.BoxGeometry(.128,.096,.065),p.dark,.116,0,1.864);
 for(let i=0;i<4;i++)mesh('battery-rib',new THREE.BoxGeometry(.005,.004,.034),p.graphite,.075+i*.021,-.050,1.865);
}

function iconGardenToolRack(context,spec){
 const {THREE,group,box,obstacle,data,mats}=context,wall=data.walls.find(w=>w.id===spec.wall);
 const y=wall.a[1]-wall.thickness/2,at=y-.091,[left,right]=spec.spanX,z=spec.railHeight;
 const finish=(color,metalness=.1,roughness=.52)=>new THREE.MeshStandardMaterial({color,metalness,roughness,side:THREE.DoubleSide});
 const p={wood:mats.oak,alloy:finish('#c1c6c5',.7),steel:finish('#586768',.53),spring:finish('#adbac0',.6),
  dark:finish('#292e30'),green:finish('#518263'),orange:finish('#eda447'),graphite:finish('#52595b')};
 box('garage-garden-tool-rail',[left,y-.026,right,y],z-.034,.068,p.steel);
 for(const tool of spec.tools){
  const model=new THREE.Group();model.name='garage-garden-'+tool.id;model.position.set(tool.x,at,0);
  const frame=iconGardenToolFrame(THREE,model);
  for(const side of [-1,1]){
   frame.rod([side*.045,.067,z],[side*.027,.001,z-.014],.009,p.alloy);
   frame.rod([side*.027,.001,z-.014],[side*.020,-.016,z+.014],.011,p.dark);
  }
  if(tool.id==='cordless-trimmer')iconGarageTrimmer(frame,p);
  else if(tool.id==='bow-rake'||tool.id==='leaf-rake')iconGarageRake(frame,p,tool);
  else iconGardenShovel(frame,p,tool.id==='scoop-shovel');
  frame.flush();
  const bounds=new THREE.Box3().setFromObject(model,true);
  group.add(model);
  obstacle(model.name,[bounds.min.x,bounds.min.y,bounds.max.x,y],bounds.min.z,bounds.max.z);
 }
}

function iconGarageOverheadStorage({THREE,group,box,obstacle,data,mats},spec){
 const wall=data.walls.find(w=>w.id===spec.wall),back=wall.a[1]-wall.thickness/2,front=back-spec.depth;
 const [left,right]=spec.spanX,{bottom,top,modules}=spec,width=(right-left)/modules;
 const cabinet=new THREE.Group();cabinet.name='garage-overhead-storage';group.add(cabinet);
 const finish=new THREE.MeshStandardMaterial({color:'#526d69',metalness:.29,roughness:.48});
 const grip=new THREE.MeshStandardMaterial({color:'#929b98',metalness:.68,roughness:.42});
 function part(name,x0,y0,x1,y1,z,height,material){
  cabinet.add(box('garage-overhead-'+name,[x0,y0,x1,y1],z,height,material));
 }
 part('shelf',left,front,right,back,bottom,.019,mats.metal);
 part('cap',left,front,right,back,top-.019,.019,mats.metal);
 part('back',left,back-.012,right,back,bottom+.019,top-bottom-.038,finish);
 for(let i=0;i<=modules;i++){
  const side=Math.min(left+i*width,right-.018);
  part('divider-'+i,side,front+.036,side+.018,back-.012,bottom+.019,top-bottom-.038,mats.metal);
 }
 for(let i=0;i<modules;i++){
  const start=left+i*width;
  for(let door=0;door<2;door++){
   const x0=start+(door?width/2-.012:.004),x1=start+(door?width-.004:width/2+.012);
   const y=front+.006+door*.015,handle=door?x1-.05:x0+.032;
   part('slider-'+i+'-'+door,x0,y,x1,y+.013,bottom+.023,top-bottom-.046,finish);
   part('finger-pull-'+i+'-'+door,handle,y-.003,handle+.018,y,bottom+.094,.102,grip);
  }
  for(const z of [bottom+.015,top-.025])part('track-'+i,start,front,start+width,front+.036,z,.010,grip);
 }
 obstacle(cabinet.name,[left,front,right,back],bottom,top);
}

const iconRav4Atlases=new WeakMap();

export function configureIconRav4Texture(THREE,atlas) {
 atlas.colorSpace=THREE.SRGBColorSpace;
 iconRav4Atlases.set(THREE,atlas);
}

// Two columns by three rows, numbered in reading order. Source coordinates start at the top left.
const rav4ViewUV=(view,u,v)=>[(view%2+u)/2,1-(Math.floor(view/2)+v)/3];
const rav4Mix=(a,b,t)=>a+(b-a)*t;
function rav4Sample(table,value) {
 let i=1;
 while(i<table.length-1&&value>table[i][0])i++;
 const a=table[i-1],b=table[i],t=Math.min(1,Math.max(0,(value-a[0])/(b[0]-a[0])));
 return a.slice(1).map((v,j)=>rav4Mix(v,b[j+1],t));
}

function rav4Context(THREE,spec) {
 const car=new THREE.Group(),atlas=iconRav4Atlases.get(THREE);
 const material=(color,metalness,roughness,map=null)=>new THREE.MeshStandardMaterial({color,metalness,roughness,map,side:THREE.DoubleSide});
 const coated=(color,map,metalness,roughness,clearcoat)=>new THREE.MeshPhysicalMaterial({
  color,map,metalness,roughness,clearcoat,clearcoatRoughness:.22,side:THREE.DoubleSide
 });
 const photo=coated(atlas?'#ffffff':spec.paintHex,atlas,.15,.41,.26);
 const glass=coated(atlas?'#eef5fa':'#283139',atlas,.06,.22,.52);
 const paint=coated(spec.paintHex,null,.32,.32,.48),roof=coated('#22252a',null,.21,.27,.54);
 const trim=material('#27282a',.14,.55),tyre=material('#27272a',.02,.92);
 const liner=material('#17181a',.01,.98);
 const metal=material('#8f9294',.70,.30),alloy=material('#343438',.63,.32);
 function mesh(name,geometry,finish){
  const part=new THREE.Mesh(geometry,finish);part.name=name;
  part.castShadow=part.receiveShadow=true;car.add(part);return part;
 }
 function skin(name,rows,finish,uvAt,reverse=false){
  const coords=[],uv=[],indices=[],n=rows[0].length;
  rows.forEach((row,i)=>row.forEach((point,j)=>{
   coords.push(...point);uv.push(...(uvAt?.(i,j,point)??[0,0]));
   if(i&&j){const d=i*n+j,a=d-n-1,b=d-n,c=d-1;
    indices.push(...(reverse?[a,c,b,b,c,d]:[a,b,c,b,d,c]));}
  }));
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(coords,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setIndex(indices);geo.computeVertexNormals();
  return mesh(name,geo,finish);
 }
 function tube(name,points,r,finish){
  const path=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)),false,'centripetal');
  return mesh(name,new THREE.TubeGeometry(path,Math.max(12,points.length*5),r,6,false),finish);
 }
 function oval(name,at,radii,finish){
  const part=mesh(name,new THREE.SphereGeometry(1,28,16),finish);
  part.position.set(...at);part.scale.set(...radii);return part;
 }
 function pad(name,at,size,material){
  const part=mesh('rav4-'+name,new THREE.BoxGeometry(...size),material);
  part.position.set(...at);
  return part;
 }
 return {THREE,spec,car,mesh,skin,tube,oval,pad,photo,glass,paint,roof,trim,tyre,metal,alloy,liner};
}

// Each station describes the bonnet/roof edge, its half-width and the side-window sill.
const rav4Profile=[
 [-2.16,.957,.784,.884],[-1.96,1.008,.806,.933],[-1.65,1.060,.808,.995],
 [-1.38,1.092,.805,1.032],[-1.08,1.131,.796,1.077],[-.80,1.156,.787,1.127],
 [-.54,1.315,.753,1.154],[-.20,1.499,.704,1.172],[.05,1.584,.679,1.181],
 [.35,1.618,.674,1.191],[.80,1.630,.675,1.198],[1.31,1.632,.683,1.207],
 [1.68,1.613,.690,1.225],[1.88,1.596,.697,1.236],[1.98,1.443,.730,1.223],
 [2.12,1.150,.828,1.112]
];
function rav4UpperProfile(y){
 let i=1;
 while(i<rav4Profile.length-1&&rav4Profile[i][0]<y)i++;
 const a=rav4Profile[i-1],b=rav4Profile[i],span=b[0]-a[0];
 const prev=rav4Profile[Math.max(0,i-2)],next=rav4Profile[Math.min(i+1,rav4Profile.length-1)];
 const t=Math.max(0,Math.min(1,(y-a[0])/span)),u=1-t;
 return a.slice(1).map((value,k)=>{
  const j=k+1;
  const left=(b[j]-prev[j])/(b[0]-prev[0]);
  const right=(next[j]-a[j])/(next[0]-a[0]);
  return u*u*(1+2*t)*value+t*t*(3-2*t)*b[j]+span*t*u*(u*left-t*right);
 });
}
const rav4Axles=[-1.38,1.31],rav4WheelRadius=.3715;
// Lip outer offset/height, followed by inner offset/height in the same section.
const rav4Cutout=[[0,.937,0,.861],[.187,.936,.166,.860],[.249,.916,.219,.842],
 [.314,.833,.276,.764],[.427,.638,.380,.578],[.485,.512,.422,.465],[.494,.282,.431,.282]];
const rav4SideWidth=y=>rav4Sample([[-2.16,.847],[-2,.900],[-1.60,.924],[-.87,.913],[.3,.902],[1.30,.924],[1.74,.918],[2.12,.865]],y)[0];

// Roof edge, shoulder and lower sill, digitized on each reference at 1000 px wide.
// The arch landmarks trace the blue/plastic joint from the nose toward the tail.
const rav4SideCameras={
 1:{view:1,height:1000*1630/2508,stations:[
  [128,297,119,305,101,399],[146,284,138,299,111,404],[174,280,161,299,147,407],
  [201,277,193,294,190,409],[240,272,237,285,235,412],[278,267,273,277,276,414],
  [317,241,315,272,316,415],[365,214,368,270,367,416],[405,199,409,269,406,417],
  [450,191,456,268,454,417],[524,186,530,267,528,419],[610,185,621,261,621,422],
  [680,190,683,253,685,419],[717,197,720,260,725,413],[736,224,745,262,754,408],
  [757,260,780,274,788,398]],
  arches:[
   [[121,407],[118,373],[126,350],[137,329],[145,318],[155,314],[190,312],[221,313],[230,317],[239,328],[250,350],[257,370],[253,403]],
   [[545,421],[535,374],[544,354],[555,333],[564,323],[576,316],[622,313],[659,314],[670,318],[682,329],[696,352],[703,372],[700,406]]],
  handles:[[404,296],[565,293]]
 },
 '-1':{view:3,height:1000*1324/2576,stations:[
  [851,237,859,246,875,340],[832,226,844,239,864,343],[806,223,820,237,838,345],
  [777,220,786,235,788,346],[744,216,743,229,744,347],[704,211,705,218,702,349],
  [666,188,669,212,670,350],[621,163,620,211,617,351],[584,148,582,210,580,352],
  [541,141,536,209,533,353],[471,135,463,207,459,354],[387,133,369,205,369,355],
  [320,137,311,198,307,353],[274,145,266,201,267,346],[255,171,250,199,239,342],
  [237,200,210,214,204,336]],
  arches:[
   [[854,341],[858,314],[851,290],[840,269],[831,257],[817,255],[789,253],[758,253],[748,260],[738,274],[727,293],[722,313],[726,337]],
   [[445,353],[453,314],[445,296],[434,275],[424,263],[413,257],[369,254],[330,255],[317,263],[307,274],[295,293],[288,312],[294,346]]],
  handles:[[581,239],[424,233]]
 }
};
const rav4ArchOffsets=rav4Cutout.slice(1).reverse().map(([d])=>-d).concat(rav4Cutout.map(([d])=>d));
for(const camera of Object.values(rav4SideCameras)){
 camera.stations=camera.stations.map((values,i)=>[rav4Profile[i][0],...values]);
 camera.arches=camera.arches.map(points=>points.map((uv,i)=>[rav4ArchOffsets[i],...uv]));
}

function rav4Side(y,side){
 const [top,roofX,belt]=rav4UpperProfile(y),camera=rav4SideCameras[side];
 const [tu,tv,bu,bv,su,sv]=rav4Sample(camera.stations,y);
 const axleIndex=y<(rav4Axles[0]+rav4Axles[1])/2?0:1,delta=y-rav4Axles[axleIndex];
 const reach=rav4Cutout.at(-1)[0],distance=Math.abs(delta);
 const [cut]=rav4Sample(rav4Cutout,distance),w=rav4SideWidth(y);
 const [au,av]=rav4Sample(camera.arches[axleIndex],delta);
 const blend=Math.max(0,1-Math.max(0,distance-reach)/.060);
 const lu=rav4Mix(su,au,blend),lv=rav4Mix(sv,av,blend);
 const zw=[cut,cut+.014,rav4Mix(cut,belt,.27),rav4Mix(cut,belt,.73),belt,rav4Mix(belt,top,.18),rav4Mix(belt,top,.67),top];
 const lowX=w-.026+.017*blend,beltX=w-.019;
 const cheek=Math.min(1,Math.max(0,Math.min(y+2.16,2.12-y))/.14);
 const relief=[0,.006,-.003,.016,0,0,0,0];
 return zw.map((z,i)=>{
  const low=i<=4;
  const t=low?(z-cut)/(belt-cut):(z-belt)/(top-belt);
  const x=low?rav4Mix(lowX,beltX,t)+relief[i]*cheek:rav4Mix(beltX,roofX,t);
  const u=low?rav4Mix(lu,bu,t):rav4Mix(bu,tu,t),v=low?rav4Mix(lv,bv,t):rav4Mix(bv,tv,t);
  return {point:[side*x,y,z],source:[u,v],uv:rav4ViewUV(camera.view,u/1000,v/camera.height)};
 });
}

// Project the raised grips back onto the photographed handle faces. The black
// recess and its shadow remain visible on the steel-blue door behind each grip.
function rav4HandlePoint(sections,u,v){
 for(let i=1;i<sections.length;i++)for(let j=1;j<sections[i].length;j++){
  const a=sections[i-1][j-1],b=sections[i-1][j],c=sections[i][j-1],d=sections[i][j];
  for(const [p,q,r] of [[a,b,c],[b,d,c]]){
   const [px,py]=p.source,[qx,qy]=q.source,[rx,ry]=r.source;
   const det=(qx-px)*(ry-py)-(qy-py)*(rx-px);
   if(Math.abs(det)<.00001)continue;
   const s=((u-px)*(ry-py)-(v-py)*(rx-px))/det,t=((qx-px)*(v-py)-(qy-py)*(u-px))/det;
   if(s>=-.00001&&t>=-.00001&&s+t<=1.00001)
    return p.point.map((value,k)=>value+(q.point[k]-value)*s+(r.point[k]-value)*t);
  }
 }
 throw new Error('RAV4 door handle lies outside the side panel');
}
function rav4DoorHandle(ctx,sections,side,index){
 const camera=rav4SideCameras[side],[u,v]=camera.handles[index];
 const vertices=[],uv=[];
 for(const radius of [1,.84,.60,.01]){
  const ring=[],tex=[];
  for(let j=0;j<=20;j++){
   const angle=j*Math.PI/10,px=u+17*radius*Math.cos(angle),py=v+2.6*radius*Math.sin(angle);
   const point=rav4HandlePoint(sections,px,py);
   const relief=.0007+.016*Math.sqrt(1-radius*radius);
   point[0]=side*Math.min(ctx.spec.bodyWidth/2,side*point[0]+relief);
   ring.push(point);tex.push(rav4ViewUV(camera.view,px/1000,py/camera.height));
  }
  vertices.push(ring);uv.push(tex);
 }
 ctx.skin('rav4-door-handle',vertices,ctx.photo,(i,j)=>uv[i][j],true);
}

const rav4Doors=[
 {row:'front',start:-.816,end:.196},
 {row:'rear',start:.238,end:1.168}
];

function rav4PanelCut(a,b,z){
 const t=(z-a.point[2])/(b.point[2]-a.point[2]);
 const mix=(p,q)=>p.map((v,i)=>rav4Mix(v,q[i],t));
 return {point:mix(a.point,b.point),uv:mix(a.uv,b.uv)};
}

function rav4DoorSection(row){
 const bottom=rav4PanelCut(row[1],row[2],Math.max(.43,row[0].point[2]+.021));
 const top=rav4PanelCut(row[6],row[7],Math.max(row[7].point[2]-.054,rav4Mix(row[6].point[2],row[7].point[2],.32)));
 return {sill:[row[0],row[1],bottom],panel:[bottom,...row.slice(2,7),top],roof:[top,row[7]]};
}

function rav4Outline(grid){
 return [
  ...grid.map(r=>r[0]),...grid.at(-1).slice(1),
  ...grid.map(r=>r.at(-1)).reverse().slice(1),...grid[0].slice(0,-1).reverse()
 ];
}

function rav4DoorLining(ctx,rows,side){
 const inset=rows.map(row=>row.map(([x,y,z])=>[x-side*(z>1.18 ? .028 : .067),y,z]));
 ctx.skin('rav4-door-lining',inset,ctx.trim,null,side<0);
 ctx.skin('rav4-door-edge',[rav4Outline(rows),rav4Outline(inset)],ctx.paint);
 const y=rows[0][0][1]+.34;
 ctx.oval('rav4-armrest',[side*.823,y,.83],[.072,.235,.045],ctx.liner);
 ctx.tube('rav4-interior-pull',[[side*.842,y-.11,.98],[side*.80,y,.975],[side*.842,y+.04,.97]],.012,ctx.metal);
}

function rav4SidePanels(ctx,sections,side){
 const photo=(name,grid)=>ctx.skin(name,grid.map(row=>row.map(p=>p.point)),ctx.photo,(i,j)=>grid[i][j].uv,side>0);
 const span=(start,end)=>sections.filter(([p])=>p.point[1]>=start&&p.point[1]<=end);
 const [front,rear]=rav4Doors;
 photo('rav4-body',span(-Infinity,front.start));
 photo('rav4-pillar',span(front.end,rear.start));
 photo('rav4-quarter',span(rear.end,Infinity));
 for(const [index,{row,start,end}] of rav4Doors.entries()){
  const slices=span(start,end).map(rav4DoorSection);
  photo('rav4-door-sill',slices.map(s=>s.sill));
  photo('rav4-roof-edge',slices.map(s=>s.roof));
  const hinge=new ctx.THREE.Group();
  hinge.name='rav4-door-'+row+'-'+side;
  hinge.position.set(side*.873,start,0);
  hinge.userData={kind:'vehicle-door',dynamic:true,side,row,step:0};
  ctx.car.add(hinge);
  const first=ctx.car.children.length;
  const panel=slices.map(s=>s.panel);
  photo('rav4-door-skin',panel);
  rav4DoorLining(ctx,panel.map(r=>r.map(p=>p.point)),side);
  rav4DoorHandle(ctx,sections,side,index);
  if(row==='front')rav4Mirror(ctx,side);
  rav4MountParts(hinge,ctx.car.children.slice(first));
 }
}

function rav4MountParts(hinge,parts){
 for(const part of parts){
  part.position.sub(hinge.position);
  part.userData.dynamic=true;
  hinge.add(part);
 }
}

function rav4Cabin(ctx){
 const {THREE,mesh,oval,liner,trim,pad}=ctx;
 pad('floor',[0,.12,.348],[1.76,2.1,.136],liner);
 pad('dashboard',[0,-.8,.89],[1.68,.32,.38],trim);
 const wheel=mesh('rav4-steering-wheel',new THREE.TorusGeometry(.171,.017,8,36),liner);
 wheel.rotation.x=1.21;wheel.position.set(.45,-.58,1.003);
 oval('rav4-steering-hub',[.45,-.61,1.003],[.091,.066,.071],trim);
 for(const x of [.30,.60])ctx.tube('rav4-steering-spoke',[[x,-.58,1.003],[.45,-.61,1.003]],.018,liner);
 pad('console',[0,-.28,.6],[.26,.98,.36],liner);
 for(const side of [-1,1]){
  const x=side*.45;
  for(const y of [-.25,.68]){
   pad('seat-base',[x,y,.502],[.48,.46,.17],liner);
   oval('seat',[x,y,.597],[.292,.32,.088],trim);
   const back=oval('seat-back',[x,y+.239,.886],[.281,.104,.375],trim);
   back.rotation.x=-.14;
   oval('head-rest',[x,y+.294,1.30],[.138,.087,.119],liner);
  }
  ctx.tube('rav4-pillar-trim',[[side*.842,.217,.43],[side*.845,.217,1.17],[side*.665,.217,1.577]],.034,liner);
  pad('threshold',[side*.80,-.015,.375],[.17,1.62,.105],trim);
 }
}

function rav4Sides(ctx) {
 const stations=new Set(rav4Profile.map(row=>row[0]));
 for(let i=1;i<rav4Profile.length;i++)for(const f of [.25,.5,.75]){
  stations.add(rav4Mix(rav4Profile[i-1][0],rav4Profile[i][0],f));
 }
 for(const axle of rav4Axles){
  for(const d of rav4ArchOffsets)stations.add(axle+d);
  for(const sign of [-1,1])stations.add(axle+sign*(rav4ArchOffsets.at(-1)+.06));
 }
 for(const {start,end} of rav4Doors){stations.add(start);stations.add(end);}
 const ys=[...stations].sort((a,b)=>a-b);
 for(const side of [-1,1]){
  const sections=ys.map(y=>rav4Side(y,side));
  rav4SidePanels(ctx,sections,side);
  for(const axle of rav4Axles){
   const arch=[],liner=[];
   for(const offset of rav4ArchOffsets){
    const [z,innerD,innerZ]=rav4Sample(rav4Cutout,Math.abs(offset));
    const y=axle+offset,iy=axle+Math.sign(offset)*innerD;
    const lipX=ctx.spec.bodyWidth/2,outerX=rav4Side(y,side)[0].point[0];
    arch.push([[side*(lipX-.128),iy,innerZ],[side*(lipX-.010),iy,innerZ],
     [side*lipX,rav4Mix(iy,y,.26),rav4Mix(innerZ,z,.26)],[outerX,y,z]]);
    liner.push([[side*.636,iy,.255],[side*.636,iy,innerZ+.007],[side*(lipX-.128),iy,innerZ]]);
   }
   ctx.skin('rav4-wheel-arch',arch,ctx.trim,null,side>0);
   ctx.skin('rav4-wheelhouse',liner,ctx.liner,null,side>0);
  }
  const sillYs=ys.filter(y=>y>=rav4Axles[0]+rav4ArchOffsets.at(-1)&&y<=rav4Axles[1]-rav4ArchOffsets.at(-1));
  const sill=sillYs.map(y=>{
   const [x,,z]=rav4Side(y,side)[0].point;
   return [[x,y,z],[x-side*.008,y,z-.012],[x-side*.045,y,z-.022],[side*.72,y,z-.018]];
  });
  ctx.skin('rav4-rocker',sill,ctx.trim,null,side<0);
 }
 ctx.skin('rav4-undertray',[[[-.75,-2.14,.28],[.75,-2.14,.28]],[[-.75,2.13,.28],[.75,2.13,.28]]],ctx.trim,null,true);
}

// Each fascia station locates the centre of its physical section and three photographed
// landmarks (image left, centreline, image right). All landmarks use original-image UVs.
const rav4FrontRows=[
 [.273,-2.262,.1923,.7665,.4690,.7753,.7457,.7665],
 [.315,-2.300,.1915,.7532,.4690,.7594,.7465,.7532],
 [.385,-2.290,.1915,.7303,.4690,.7347,.7465,.7303],
 [.455,-2.274,.1890,.7073,.4690,.7082,.7489,.7073],
 [.506,-2.253,.1874,.6905,.4690,.6852,.7505,.6905],
 [.553,-2.275,.1874,.6791,.4690,.6711,.7505,.6791],
 [.601,-2.267,.1874,.6623,.4690,.6561,.7505,.6623],
 [.702,-2.251,.1882,.6217,.4690,.6155,.7497,.6217],
 [.758,-2.255,.1882,.5970,.4690,.5925,.7497,.5970],
 [.791,-2.266,.1882,.5837,.4690,.5811,.7497,.5837],
 [.823,-2.261,.1898,.5696,.4690,.5687,.7481,.5696],
 [.862,-2.228,.1931,.5537,.4690,.5546,.7449,.5537],
 [.898,-2.227,.1971,.5387,.4690,.5404,.7409,.5387],
 [.931,-2.225,.2059,.5184,.4690,.5228,.7320,.5184],
 [.957,-2.200,.2164,.5016,.4690,.5122,.7216,.5016],
];
const rav4HatchBottom=.706;
const rav4RearRows=[
 [.265,2.246,.3107,.6966,.5681,.6917,.7632,.6917],
 [.320,2.300,.3100,.6811,.5681,.6724,.7668,.6782],
 [.415,2.289,.3071,.6511,.5681,.6443,.7718,.6463],
 [.495,2.258,.3050,.6240,.5681,.6172,.7739,.6192],
 [.535,2.256,.3050,.6095,.5681,.6027,.7739,.6027],
 [.570,2.281,.3050,.5969,.5681,.5921,.7747,.5901],
 [.616,2.269,.3057,.5795,.5681,.5747,.7747,.5756],
 [rav4HatchBottom,2.239,.3078,.5505,.5681,.5456,.7747,.5447],
 [.782,2.231,.3100,.5244,.5681,.5234,.7732,.5176],
 [.854,2.224,.3114,.4982,.5681,.4982,.7718,.4953],
 [.940,2.224,.3129,.4702,.5681,.4673,.7711,.4663],
 [1.016,2.230,.3157,.4412,.5681,.4431,.7704,.4412],
 [1.049,2.238,.3186,.4286,.5681,.4334,.7682,.4315],
 [1.087,2.224,.3251,.4150,.5681,.4170,.7589,.4150],
 [1.122,2.182,.3401,.4054,.5681,.4073,.7503,.4044],
 [1.150,2.160,.3695,.3880,.5681,.3957,.7388,.3889],
];
function rav4TransverseUV(landmarks,t) {
 const edge=t<0?0:4;
 return [rav4Mix(landmarks[2],landmarks[edge],Math.abs(t)),rav4Mix(landmarks[3],landmarks[edge+1],Math.abs(t))];
}
function rav4Inset(value,outerLow,innerLow,innerHigh,outerHigh) {
 return Math.max(0,Math.min(1,(value-outerLow)/(innerLow-outerLow),(outerHigh-value)/(outerHigh-innerHigh)));
}
function rav4CapRow(end,row,t,edge) {
 const front=end<0,y=front?-2.16:2.12,[z,center]=row,k=Math.abs(t);
 const width=rav4Sample(edge,z)[0];
 let inset;
 if(front){
  const duct=rav4Inset(k,.68,.78,.87,.96)*rav4Inset(z,.506,.568,.748,.815);
  const lamp=rav4Inset(k,.49,.59,.82,.96)*rav4Inset(z,.820,.856,.913,.950);
  const grille=rav4Inset(k,-1,-.5,.51,.65)*rav4Inset(z,.315,.385,.482,.553);
  inset=.054*duct+.026*lamp+.023*grille;
 }else{
  const plate=rav4Inset(k,-1,-.5,.30,.45)*rav4Inset(z,.782,.854,.989,1.016);
  const bumper=rav4Inset(k,.66,.72,.81,.92)*rav4Inset(z,.265,.320,.495,.570);
  inset=-.034*plate-.041*bumper;
 }
 // Round the return into the wing. A vertical tangent at its outside edge
 // lets the long side-panel highlight continue around the bumper corner.
 const corner=Math.max(0,(k-.73)/.27);
 const lateral=k+.27*corner*corner*(1-corner);
 return [Math.sign(t)*lateral*width,rav4Mix(center,y,k**4)+inset,z+(1-k*k)*(front?.018:.009)];
}
function rav4EndSection(y) {
 return rav4Side(y,1).map(({point:[x,,z]})=>[z,x]);
}
function rav4FasciaFinish(ctx){
 if(!ctx.photo.map)return ctx.photo;
 const finish=ctx.photo.clone();
 finish.onBeforeCompile=shader=>{
  shader.vertexShader=shader.vertexShader
   .replace('#include <common>','#include <common>\nattribute vec3 wingSample; varying vec3 vWingSample;')
   .replace('#include <uv_vertex>','#include <uv_vertex>\nvWingSample=wingSample;');
  shader.fragmentShader=shader.fragmentShader
   .replace('#include <common>','#include <common>\nvarying vec3 vWingSample;')
   .replace('#include <map_fragment>',`diffuseColor *= mix(texture2D(map,vMapUv),
    texture2D(map,vWingSample.xy),vWingSample.z);`);
 };
 return finish;
}
function rav4FasciaCorners(ctx,part,end,stations,ticks){
 const y=end<0?-2.16:2.12;
 const sides=[-1,1].map(side=>rav4Side(y,side).map(p=>[p.point[2],...p.uv]));
 const samples=[],normal=part.geometry.attributes.normal;
 for(const [i,[z]] of stations.entries())for(const [j,t] of ticks.entries()){
  const side=t<0?-1:1,edge=Math.max(0,(Math.abs(t)-.82)/.18);
  const weight=edge*edge*(3-2*edge);
  samples.push(...rav4Sample(sides[side<0?0:1],z),weight);
  if(edge>0){
   const index=i*ticks.length+j;
   const n=new ctx.THREE.Vector3().fromBufferAttribute(normal,index);
   n.lerp(new ctx.THREE.Vector3(side,0,Math.max(-.25,n.z)),weight*.86).normalize();
   normal.setXYZ(index,n.x,n.y,n.z);
  }
 }
 part.geometry.setAttribute('wingSample',new ctx.THREE.Float32BufferAttribute(samples,3));
}
function rav4Faces(ctx) {
 const finish=rav4FasciaFinish(ctx);
 const ticks=Array.from({length:65},(_,j)=>(j-32)/32);
 for(const [end,table,view] of [[-1,rav4FrontRows,5],[1,rav4RearRows,2]]){
  const edge=rav4EndSection(end<0?-2.16:2.12);
  const heights=[...new Set([...table.map(row=>row[0]),...edge.map(row=>row[0])])].sort((a,b)=>a-b);
  const stations=heights.map(z=>[z,...rav4Sample(table,z)]);
  function panel(name,levels,columns){
   const rows=levels.map(row=>columns.map(t=>rav4CapRow(end,row,t,edge)));
   const uv=(i,j)=>rav4ViewUV(view,...rav4TransverseUV(levels[i].slice(2),-end*columns[j]));
   const part=ctx.skin(name,rows,finish,uv,end>0);
   rav4FasciaCorners(ctx,part,end,levels,columns);
   return rows;
  }
  if(end<0){
   panel('rav4-grille',stations,ticks);
   continue;
  }
  const upper=stations.filter(([z])=>z>=rav4HatchBottom);
  panel('rav4-bumper',stations.filter(([z])=>z<=rav4HatchBottom),ticks);
  for(const side of [-1,1])panel('rav4-rear-corner',upper,ticks.filter(t=>side*t>=.75));
  const rows=panel('rav4-tailgate',upper,ticks.filter(t=>Math.abs(t)<=.75));
  rav4HatchLining(ctx,rows);
  const lip=rows[0];
  ctx.skin('rav4-loading-sill',[lip,lip.map(([x])=>[x,2.035,.702])],ctx.trim);
  for(const side of [-1,1]){
   const edgeLine=rows.map(row=>side===1?row.at(-1):row[0]);
   const inner=edgeLine.map(([x,,z])=>[x,2.02,z]);
   ctx.skin('rav4-cargo-jamb',[edgeLine,inner,inner.map(([,y,z])=>[side*.708,y,z])],ctx.trim);
   ctx.tube('rav4-hatch-seal',inner,.012,ctx.liner);
  }
 }
}

function rav4HatchLining({skin,trim},rows){
 const inside=rows.map(row=>row.map(([x,,z])=>[x,2.048+.08*(z-rav4HatchBottom),z]));
 skin('rav4-hatch-lining',inside,trim);
 skin('rav4-hatch-rim',[rav4Outline(rows),rav4Outline(inside)],trim);
}

function rav4Hatch(ctx){
 const {THREE,car,tube,pad,liner}=ctx;
 const hinge=new THREE.Group();
 hinge.name='rav4-hatch';
 hinge.position.set(0,1.88,1.596);
 hinge.userData={kind:'vehicle-hatch',dynamic:true,row:'hatch',step:0};
 car.add(hinge);
 const parts=['tailgate','hatch-lining','hatch-rim','rear-glass','spoiler'].map(name=>car.getObjectByName('rav4-'+name));
 for(const side of [-1,1]){
  const rail=[[.67,1.888,1.58],[.72,1.98,1.423],[.805,2.11,1.15]];
  parts.push(tube('rav4-glass-trim',rail.map(([x,y,z])=>[side*x,y,z]),.018,liner));
 }
 const grip=pad('hatch-pull',[0,2.059,.842],[.27,.002,.054],liner);
 grip.rotation.x=-.08;
 parts.push(grip);
 rav4MountParts(hinge,parts);
}

function rav4CargoBay(ctx){
 const {pad,skin,trim,liner,metal}=ctx;
 pad('cargo-floor',[0,1.555,.665],[1.47,1.0,.068],liner);
 pad('cargo-latch',[0,2.125,.712],[.112,.055,.008],metal);
 for(const side of [-1,1]){
  const seat=pad('cargo-backrest',[side*.333,1.05,.935],[.655,.089,.51],trim);
  seat.rotation.x=-.14;
  pad('cargo-arch',[side*.689,1.50,.81],[.26,.83,.26],trim);
  pad('cargo-side',[side*.743,1.6,.931],[.102,.96,.466],liner);
  const pillar=[1.58,1.68,1.8,1.88,1.98,2.06,2.12].map(y=>{
   const [z,w]=rav4UpperProfile(y);
   return [[side*.699,Math.min(y,2.076),1.147],[side*(w-.027),y,z-.016]];
  });
  skin('rav4-cargo-pillar',pillar,trim);
  pad('cargo-light',[side*.688,1.85,1.046],[.012,.11,.033],metal);
 }
}

const rav4Decks=[
 ['rav4-bonnet',-2.16,-.80,'paint'],
 ['rav4-windscreen',-.80,.05,'glass',5,[
  [.2574,.4577,.4690,.4665,.6805,.4577],[.3137,.3570,.4690,.3500,.6242,.3570]]],
 ['rav4-roof',.05,1.88,'roof'],
 ['rav4-rear-glass',1.88,2.12,'glass',2,[
  [.4176,.2463,.5524,.2424,.6886,.2472],rav4RearRows.at(-1).slice(2)]],
];
function rav4Deck(ctx) {
 const ts=Array.from({length:65},(_,j)=>(j-32)/32);
 for(const [name,start,end,finish,view,landmarks] of rav4Decks){
  const ys=[...new Set([start,end,...rav4Profile.map(row=>row[0]).filter(y=>y>start&&y<end),
   ...Array.from({length:13},(_,i)=>rav4Mix(start,end,(i+1)/14))])].sort((a,b)=>a-b);
  const bonnet=name==='rav4-bonnet',rear=name==='rav4-rear-glass';
  const edge=bonnet||rear?rav4EndSection(bonnet?start:end):null;
  const rows=ys.map(y=>ts.map(t=>{
   const [z,w]=rav4UpperProfile(y),k=Math.abs(t),f=(y-start)/(end-start);
   let offset=0,crease=0;
   if(bonnet){
    offset=(rav4CapRow(-1,rav4FrontRows.at(-1),t,edge)[1]-start)*(1-f);
    const ridge=rav4Mix(.61,.74,f),along=Math.sin(Math.PI*f);
    crease=along*(.024*Math.exp(-((k-ridge)**2)/.0038)-.009*Math.exp(-((k-ridge+.09)**2)/.0025));
   }
   if(rear)offset=(rav4CapRow(1,rav4RearRows.at(-1),t,edge)[1]-end)*f;
   const crown=rear?rav4Mix(.018,.009,f):.018;
   const corner=Math.max(0,(k-.73)/.27);
   const endBlend=bonnet?1-f:rear?f:0;
   const lateral=t+Math.sign(t)*.27*corner*corner*(1-corner)*endBlend;
   return [lateral*w,y+offset,z+crown*(1-k*k)+crease];
  }));
  ctx.skin(name,rows,ctx[finish],landmarks?(i,j)=>{
   const t=rear?-ts[j]:ts[j],f=(ys[i]-start)/(end-start);
   const a=rav4TransverseUV(landmarks[0],t),b=rav4TransverseUV(landmarks[1],t);
   return rav4ViewUV(view,rav4Mix(a[0],b[0],f),rav4Mix(a[1],b[1],f));
  }:null);
 }
}

function rav4SplitSpokes(THREE) {
 const positions=[],indices=[];
 function blade(angle,stations){
  const first=positions.length/3,cos=Math.cos(angle),sin=Math.sin(angle);
  for(const [radius,offset,half,depth] of stations){
   for(const [t,x] of [[-half,-.018],[half,-.018],[half,0],[half*.1,.004],[-half,0]]){
    const tangent=offset+t;
    positions.push(depth+x,radius*cos-tangent*sin,radius*sin+tangent*cos);
   }
  }
  for(let i=1;i<stations.length;i++)for(let j=0;j<5;j++){
   const a=first+(i-1)*5+j,b=first+(i-1)*5+(j+1)%5;
   indices.push(a,b,b+5,a,b+5,a+5);
  }
  const last=first+(stations.length-1)*5;
  for(let j=1;j<4;j++)indices.push(first,first+j+1,first+j,last,last+j,last+j+1);
 }
 for(let i=0;i<10;i++){
  const angle=i*Math.PI/5;
  blade(angle,[[.045,0,.014,.096],[.085,0,.014,.090],[.120,0,.009,.094]]);
  for(const branch of [-1,1])blade(angle,[
   [.105,branch*.003,.0078,.092],[.143,branch*.008,.0068,.096],
   [.195,branch*.016,.0068,.099],[.244,branch*.025,.0082,.103]
  ]);
 }
 const geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
 geometry.setIndex(indices);geometry.computeVertexNormals();
 return geometry;
}

function rav4Wheels(ctx) {
 const {THREE,mesh,tyre,trim,alloy,metal}=ctx,r=rav4WheelRadius;
 const halfWidth=.235/2,bead=.251;
 const turned=profile=>new THREE.LatheGeometry(profile.map(([radius,depth])=>new THREE.Vector2(radius,depth)),80);
 const rubber=turned([[bead,-.102],[.303,-halfWidth],[.341,-.114],[.364,-.095],[r,-.081],
  [r,.081],[.364,.095],[.341,.114],[.303,halfWidth],[bead,.102]]);
 const barrel=turned([[.247,-.102],[.251,-.103],[.254,-.097],[.254,.099],[.252,.108],
  [.242,.108],[.237,.103],[.237,.092],[.243,.084],[.244,-.093],[.247,-.102]]);
 const spokes=rav4SplitSpokes(THREE);
 const backingPlate=turned([[.045,-.012],[.183,-.012],[.188,-.008],[.186,-.004],[.045,-.004]]);
 const rotor=turned([[.061,.026],[.165,.026],[.168,.029],[.168,.037],[.165,.039],[.061,.039],[.061,.026]]);
 const graphite=new THREE.MeshStandardMaterial({color:'#3c3e40',metalness:.50,roughness:.34});
 const steel=new THREE.MeshStandardMaterial({color:'#767979',metalness:.62,roughness:.53,side:THREE.DoubleSide});
 const caliper=new THREE.BoxGeometry(.033,.043,.081);
 const cap=new THREE.CylinderGeometry(.032,.035,.008,36),hub=new THREE.CylinderGeometry(.062,.065,.028,48);
 const bolt=new THREE.CylinderGeometry(.0065,.0075,.007,6);
 const treadGeometry=new THREE.TorusGeometry(r-.002,.0016,5,64);
 const ridgeGeometry=new THREE.TorusGeometry(.274,.0013,6,80);
 for(const y of rav4Axles)for(const side of [-1,1]){
  const center=side*.798;
  function turnedPart(name,geometry,finish,depth=0,dy=0,dz=0){
   const part=mesh(name,geometry,finish);
   part.rotation.z=-side*Math.PI/2;part.position.set(center+side*depth,y+dy,r+dz);
   return part;
  }
  turnedPart('rav4-tyre',rubber,tyre);
  turnedPart('rav4-inner-rim',barrel,alloy);
  const face=mesh('rav4-alloy',spokes,graphite);
  face.position.set(center,y,r);face.scale.x=side;
  turnedPart('rav4-brake-rotor',rotor,steel);
  turnedPart('rav4-brake-shield',backingPlate,trim);
  const clamp=mesh('rav4-brake-caliper',caliper,alloy);
  clamp.position.set(center+side*.046,y-.145,r+.025);clamp.rotation.x=-.16;
  turnedPart('rav4-hub',hub,graphite,.084);
  turnedPart('rav4-center-cap',cap,alloy,.100);
  for(let i=0;i<5;i++){
   const a=i*2*Math.PI/5+Math.PI/2;
   turnedPart('rav4-lug',bolt,metal,.100,.046*Math.cos(a),.046*Math.sin(a));
  }
  for(const dx of [-.068,-.025,.025,.069]){
   const tread=mesh('rav4-tread',treadGeometry,trim);
   tread.rotation.y=Math.PI/2;tread.position.set(center+dx,y,r);
  }
  const ridge=mesh('rav4-sidewall-ridge',ridgeGeometry,tyre);
  ridge.rotation.y=Math.PI/2;ridge.position.set(center+side*.109,y,r);
 }
}

function rav4Mirror({spec,tube,skin,trim,roof,metal},side){
 const outer=spec.mirrorWidth/2,sx=x=>side*x;
 tube('rav4-mirror-arm',[[sx(.855),-.694,1.085],[sx(.924),-.664,1.145],[sx(outer-.113),-.650,1.207]],.027,trim);
 const corners=[[-.077,-.046],[.055,-.052],[.092,-.034],[.099,.010],[.084,.041],
  [.044,.057],[-.052,.059],[-.089,.041],[-.099,.010],[-.096,-.027],[-.077,-.046]];
 const shell=(y,scale)=>corners.map(([x,z])=>[sx(outer-.099+x*scale),y,1.226+z*scale]);
 skin('rav4-mirror',[shell(-.745,.05),shell(-.734,.55),shell(-.700,.91),
  shell(-.645,1),shell(-.602,.97),shell(-.595,.90)],roof,null,side<0);
 skin('rav4-mirror-glass',[shell(-.595,.90),shell(-.599,.82),shell(-.594,.01)],metal,null,side<0);
}

function rav4Accessories({spec,mesh,THREE,skin,tube,trim,roof}) {
 for(const side of [-1,1]){
  const sx=x=>side*x;
  const path=[[.12,1.599],[.27,1.635],[.48,1.649],[.9,1.651],[1.35,1.651],[1.65,1.636],[1.76,1.600]];
  tube('rav4-roof-rail',path.map(([y,z])=>[sx(.593),y,z]),.018,trim);
 }
 const fin=mesh('rav4-shark-fin',new THREE.SphereGeometry(1,24,16),roof);
 fin.scale.set(.029,.086,.036);fin.position.set(0,1.37,spec.height-.036);
 const spoiler=[[-.80,1.880,1.604],[-.65,1.925,1.613],[0,1.948,1.628],[.65,1.925,1.613],[.80,1.880,1.604]];
 skin('rav4-spoiler',[spoiler.map(([x,y,z])=>[x*.865,1.88,z-.004]),spoiler,spoiler.map(([x,y,z])=>[x,y-.006,z-.035])],roof);
 // The flush charging door lies on the left front wing. Its crease follows the painted surface.
 const flap=[[.913,-1.136,.801],[.918,-1.134,.93],[.917,-1.115,.959],[.914,-.916,.967],
  [.915,-.891,.947],[.913,-.895,.811],[.915,-.920,.790],[.914,-1.112,.787],[.913,-1.136,.801]];
 tube('rav4-charge-flap',flap,.0022,trim);
}

function iconRav4Model(THREE,spec,mirrorPlan) {
 const ctx=rav4Context(THREE,spec);
 rav4Sides(ctx);rav4Faces(ctx);rav4Deck(ctx);rav4Wheels(ctx);rav4Accessories(ctx);rav4Cabin(ctx);
 rav4Hatch(ctx);rav4CargoBay(ctx);
 ctx.car.name=spec.id;ctx.car.userData={...spec,kind:'garage-vehicle'};
 if(mirrorPlan)ctx.car.scale.x=-1;
 return ctx.car;
}

function iconHangBicycle({THREE,group,beam,obstacle,mats},spec){
 const bike=iconBicycle(THREE,spec);
 bike.rotation.z=(spec.headingDeg??0)*Math.PI/180;
 const {min,max}=new THREE.Box3().setFromObject(bike,true);
 group.add(bike);
 for(const dy of [-.16,.025]){
  const {x,y,z}=new THREE.Vector3(.035,dy,.83).applyMatrix4(bike.matrix);
  beam(spec.id+'-hook-'+dy,[.475,y,z],[x,y,z],.013,mats.metal);
  beam(spec.id+'-peg-'+dy,[x,y,z],[x,y,z+.09],.013,mats.dark);
 }
 obstacle(spec.id,[min.x,min.y,max.x,max.y],min.z,max.z);
}

function iconConnectWallbox({THREE,group,beam,mats,mesh,wallboxLead},car){
 const {plug,coil}=wallboxLead;
 const flap=car.getObjectByName('rav4-charge-flap');
 flap.geometry.computeBoundingBox();
 car.updateMatrix();flap.updateMatrix();
 const socket=flap.geometry.boundingBox.getCenter(new THREE.Vector3()).applyMatrix4(flap.matrix).applyMatrix4(car.matrix);
 const {x,y,z}=socket,base=x-.13;
 const connection=new THREE.Group();connection.name='ev-connection';group.add(connection);
 connection.add(beam('ev-inlet',[x+.018,y,z],[x-.025,y,z],.071,mats.dark),
  beam('ev-connector',[x-.025,y,z],[base,y,z],.045,coil.material),plug);
 plug.position.set(base,y,z-.045);
 plug.rotation.set(0,.35,-Math.PI/2);
 const start=new THREE.Vector3(...wallboxLead.start);
 const cable=new THREE.CatmullRomCurve3([
  start,new THREE.Vector3(start.x+.054,start.y,start.z-.17),
  new THREE.Vector3((start.x+base)/2,y-.09,.55),
  new THREE.Vector3(base-.064,y,.68),new THREE.Vector3(base-.023,y,z-.103)
 ]);
 connection.add(mesh(new THREE.TubeGeometry(cable,36,.010,10,false),coil.material,'ev-charging-lead'));
}

export function addIconGarage(context) {
 const {THREE,group,box,mats,data}=context,spec=data.garageFitout;
 iconGarageCabinet(context,spec.workbench);
 if(spec.sideWallCabinets)iconGarageCabinet(context,spec.sideWallCabinets);
 if(spec.gardenToolRack)iconGardenToolRack(context,spec.gardenToolRack);
 if(spec.overheadStorage)iconGarageOverheadStorage(context,spec.overheadStorage);
 for(const vehicle of spec.vehicles){
  const car=iconRav4Model(THREE,vehicle,group.matrix.determinant()<0);
  car.position.set(...vehicle.center);car.rotation.z=vehicle.headingDeg*Math.PI/180;group.add(car);
  if(context.wallboxLead&&vehicle.id===spec.chargingVehicle)iconConnectWallbox(context,car);
 }
 for(const bike of spec.bikes)iconHangBicycle(context,bike);
 for(const x of [1.85,4.95]){
  box('garage-linear-'+x,[x-.035,2.14,x+.035,3.26],2.761,.033,mats.lamp);
  const light=new THREE.PointLight('#fff5dd',15,6,2);light.position.set(x,2.70,2.63);group.add(light);
 }
}
