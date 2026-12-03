// Bake the mobile exterior scene at build time from the published site's metric data.
import { readFileSync, writeFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { gzipSync } from 'node:zlib';
import { buildHouse191Stodola2 } from '../src/model/stodola2-191.js';
import { iconPlanPoint, roofWindowOpenings } from '../src/model/roof-windows.js';

const dir = new URL('../trzy-domy-3d/', import.meta.url);
const desktop = new URL('standalone.html', dir);
const page = readFileSync(desktop, 'utf8');

function between(start, end) {
  const offset = page.indexOf(start);
  const limit = page.indexOf(end, offset + start.length);
  if (offset < 0 || limit < 0) throw new Error('Missing scene source: ' + start);
  return page.slice(offset, limit);
}

function literal(name) {
  const prefix = 'const ' + name + '=';
  return JSON.parse(between(prefix, ';\n').slice(prefix.length));
}

// The desktop page owns the placement functions; run its pure geometry code without a renderer.
const [site, garden, icon, neighbors] = literal('[source,garden,house,neighbors]');
const woods = literal('woodyPlantings');
const placement = between('function buildHouse191Stodola(', 'const model191=');
const stodoła = runInNewContext(placement + '\nbuildHouse191Stodola(icon, neighbors)', {icon, neighbors});
const optimized = buildHouse191Stodola2(stodoła);
const landscaping = Object.fromEntries(['polygons','objects','trees','lines','circles'].map(key =>
  [key, [...garden[key], ...neighbors.gardenAdditions[key]]]));
const gardenCode = between('function clipRingHalfPlane(', 'const refStodolaMeta191=') +
  between('const sharedHedge191Segs=', 'for(const p of cutTerrainSurfaces(landscaping.polygons');
const {sharedHedge191Segs, greenhouse191Spec, compost191Spec} = runInNewContext(
  gardenCode + '\n;({sharedHedge191Segs,greenhouse191Spec,compost191Spec})', {landscaping, neighbors});

const importMap = JSON.parse(between('<script type="importmap">', '</script>').split('>')[1]);
const {ShapeUtils, Vector2} = await import(importMap.imports['three/core']);
const materials = new Map();
const round = value => Math.round(value * 100) / 100;
function mesh(color, points, faces) {
  if (!/^#[a-f\d]{6}$/i.test(color)) throw new Error('Invalid scene color: '+color);
  let batch = materials.get(color);
  if (!batch) {
    batch = {color, positions: [], indices: [], lookup: new Map()};
    materials.set(color, batch);
  }
  const lookup = points.map(point => {
    const position = point.map(round);
    if (position.length !== 3 || !position.every(Number.isFinite)) throw new Error('Invalid 3D position');
    const key = position.join(',');
    if (!batch.lookup.has(key)) {
      batch.lookup.set(key, batch.positions.length / 3);
      batch.positions.push(...position);
    }
    return batch.lookup.get(key);
  });
  for (const face of faces) {
    if (!face.every(i=>Number.isInteger(i) && i>=0 && i<points.length)) throw new Error('Invalid face index');
    for (let i = 1; i < face.length - 1; i++) {
      const tri = [lookup[face[0]],lookup[face[i]],lookup[face[i+1]]];
      if (new Set(tri).size === 3) batch.indices.push(...tri);
    }
  }
}

function openRing(points) {
  return points.filter((p,i) => {
    const last = points[(i+points.length-1)%points.length];
    return Math.hypot(p[0]-last[0],p[1]-last[1]) > .003;
  });
}

function simplify(ring) {
  const points = openRing(ring);
  // Sub-centimetre outlines on flagstones and circular flower beds offer no visible detail in the overview.
  for (let i=0; points.length>4 && i<points.length;) {
    const a=points[(i+points.length-1)%points.length], b=points[i], c=points[(i+1)%points.length];
    const dx=c[0]-a[0], dy=c[1]-a[1], length=dx*dx+dy*dy;
    const t=length ? Math.max(0,Math.min(1,((b[0]-a[0])*dx+(b[1]-a[1])*dy)/length)) : 0;
    if (Math.hypot(b[0]-a[0]-t*dx,b[1]-a[1]-t*dy)<.015) points.splice(i,1);
    else i++;
  }
  return points;
}

function flat(color, ring, z, holes=[]) {
  const rings=[ring,...holes].map(simplify).filter(r=>r.length>=3);
  if (!rings.length) return;
  const [outside,...inside]=rings.map(r=>r.map(([x,y])=>new Vector2(x,y)));
  mesh(color, rings.flat().map(([x,y])=>[x,y,z]), ShapeUtils.triangulateShape(outside,inside));
}

function surface(color, geometry, z) {
  for (const [ring,...holes] of geometry.type==='Polygon'?[geometry.coordinates]:geometry.coordinates)
    flat(color,ring,z,holes);
}

function prism(color, ring, top, base=0) {
  const points=openRing(ring);
  flat(color,points,top);
  for (let i=0;i<points.length;i++) {
    const a=points[i], b=points[(i+1)%points.length];
    mesh(color,[[...a,base],[...b,base],[...b,top],[...a,top]],[[0,1,2,3]]);
  }
}

const circular = ([x,y],r,n=12) => Array.from({length:n},(_,i)=>
  [x+r*Math.cos(i*2*Math.PI/n),y+r*Math.sin(i*2*Math.PI/n)]);
function fence(points,height,color='#4c5048',width=.10) {
  for (let i=1;i<points.length;i++) {
    const [a,b]=points.slice(i-1,i+1), dx=b[0]-a[0],dy=b[1]-a[1], l=Math.hypot(dx,dy);
    if (l<.01) continue;
    const nx=-dy/l*width/2, ny=dx/l*width/2;
    prism(color,[[a[0]+nx,a[1]+ny],[b[0]+nx,b[1]+ny],[b[0]-nx,b[1]-ny],[a[0]-nx,a[1]-ny]],height);
  }
}

const colors={timber:'#514b43',roof:'#424847',glass:'#8baeb4',frame:'#37403c',pergolaFrame:'#383c39',
  garage:'#42463e',canopy:'#4c504c',plaster:'#d9d4c7',white:'#f0ece1',stone:'#aaa293'};
function building(model) {
  for (const part of model.meshes) mesh(part.color || colors[part.material] || '#cfc8ba',part.vertices,part.faces);
  if (model===icon || model===optimized) {
    for (const opening of roofWindowOpenings(model,{houses:[]}))
      mesh(colors.glass,opening.vertices,[[0,1,2,3]]);
  }
}

const parcels=Object.entries(neighbors.parcels);
const extent=parcels.flatMap(([,parcel])=>parcel.coordinates[0]);
const bounds=[Math.min(...extent.map(p=>p[0])),Math.min(...extent.map(p=>p[1])),
  Math.max(...extent.map(p=>p[0])),Math.max(...extent.map(p=>p[1]))].map(round);
for (const [id,parcel] of parcels) surface({'190':'#aaba88','191':'#abbb8d','193':'#a3b682'}[id],parcel,-.04);
// The surrounding terrain and road end at the same model edge.
const tile=[bounds[0]-7,bounds[1]-11,bounds[2]+10,bounds[3]+7];
flat('#cdd3bd',[[tile[0],tile[1]],[tile[2],tile[1]],[tile[2],tile[3]],[tile[0],tile[3]]],-.18);
const clip = runInNewContext(between('function clipRingHalfPlane(', 'const refStodolaMeta191=')+'\nclipRingHalfPlane');
function clipToTile(ring) {
  let out=ring;
  for (const [axis,limit,sign] of [[0,tile[0],1],[0,tile[2],-1],[1,tile[1],1],[1,tile[3],-1]])
    out=clip(out,p=>(p[axis]-limit)*sign);
  return out;
}
function surroundingSurface(color,geometry,z) {
  for (const [outer,...holes] of geometry.type==='Polygon'?[geometry.coordinates]:geometry.coordinates)
    flat(color,clipToTile(outer),z,holes.map(clipToTile));
}
surroundingSurface('#b3b4a9',neighbors.road,-.08);
for (const parcel of Object.values(neighbors.context.parcels)) surroundingSurface('#b5c29e',parcel,-.12);
for (const model of neighbors.context.buildings) building(model);

building(icon);
building(optimized);
building(neighbors.houses.find(h=>h.parcel==='190'));

const plot=site.variants.find(p=>p.id==='aktualny');
for (const [key,color] of [['driveway','#bdbdaf'],['entry','#d2caba'],['terrace','#cbb9a0']]) surface(color,plot[key],.085);
for (const s of neighbors.surfaces.filter(s=>s.parcel!=='191')) surface(s.color,s.geometry,s.z);

// Capture the same computed /191 paving polygons as the default desktop design.
const paving = between('let driveway191FelicjeMesh=', "region(plot.terrace,");
const capture = (ring,z,color) => ({ring,z,color,userData:{}});
const {drive,terrace,drivewayEnds} = runInNewContext(paving+
  '\n;({drive:driveway191StodolaMesh,terrace:terrace191Stodola2Mesh,drivewayEnds:stodola191DrivewayPts})',
  {neighbors,stodola191:stodoła,stodola2191:optimized,iconPlanPoint,surface:capture,region:()=>{}});
for (const part of [drive,terrace]) flat(part.color,part.ring,part.z);
const point191=(x,y)=>iconPlanPoint(optimized.metadata,x,y,0).slice(0,2);
const entryCode=between('  // Podest za bramką wejściową','  // 2 minimalistyczne słupki LED');
const addLocalBox=(x0,y0,x1,y1,z,h,color)=>flat(color,
  [[x0,y0],[x1,y0],[x1,y1],[x0,y1]].map(p=>point191(...p)),z+h);
runInNewContext(entryCode,{addLocalBox,gateX:7.15,gSideX:7.50,doorY:3.51,
  slabMat:'#d8d9d4',grMat:'#787a76',curbMat:'#46494c'});

const plantColors={shared_boundary:'#8ba675',sand:'#e4d3a8',gravel:'#c8bea7',planting:'#7d905e',
  podest:'#b69b79',baza:'#aa9678',paving:'#c5c6b8'};
for (const p of landscaping.polygons) {
  if (p.kind==='lawn') continue; // Parcel grass is continuous underneath the other layers.
  flat(plantColors[p.kind] || p.color,p.ring,p.z+.012+(p.height || 0),p.holes);
}
const planted=runInNewContext(between('function clipRingHalfPlane(', 'const woodyBeds=')+'\nwoodyParcelsClean',
  {stodola2191:optimized,stodola191:stodoła,iconPlanPoint,woodyPlantings:woods,greenhouse191Spec});
for (const parcel of planted) for (const bed of parcel.beds) flat('#89966c',bed.ring,.008,bed.holes);
for (const item of landscaping.circles) prism('#494a40',circular(item.center,item.radius),item.height);
for (const seg of sharedHedge191Segs) fence(seg,1.28,'#6c8454',.4);

for (const f of landscaping.lines) {
  if(f.kind==='safety') continue;
  let points=f.points;
  if(f.id==='brama-191-0') points=[[22.68,3.20],[21.87,2.32]];
  if(f.id==='shared-fence-0') points=points.slice(0,3);
  if(f.id==='shared-fence-1') points=[[23.888,8.021],...points.slice(5)];
  fence(points,f.height);
}
neighbors.fences.forEach((f,i)=>{
  if(i===5) return;
  fence(i===4 ? f.points.slice(0,4) : i===0 ? [[23.888,8.021],[24.45,8.63],f.points[1]] : f.points,f.height);
});
for (const f of [...neighbors.vehicleGates,...neighbors.pedestrianGates].filter(f=>f.parcel!=='191')) fence(f.points,f.height);
const {r1,r2,rA,rB,gA,gB}=drivewayEnds;
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const [nearA,nearB]=dist(r1,rA)<dist(r2,rA)?[r1,r2]:[r2,r1];
for (const path of [[rA,nearA],[nearB,rB],[r1,gA],[r2,gB]]) fence(path,1.6);

function tree({center,height,crownRadius:r},index) {
  prism('#82765d',circular(center,r*.12,5),height*.62);
  const levels=[[.32,.08],[.5,.87],[.70,1],[.89,.68],[1,.035]];
  const points=levels.flatMap(([z,scale],j)=>Array.from({length:7},(_,i)=>{
    const angle=(i+.18*(j%2)+index*.3)*Math.PI*2/7;
    return [center[0]+r*scale*Math.cos(angle),center[1]+r*scale*Math.sin(angle),height*z];
  }));
  const sides=Array.from({length:28},(_,i)=>{
    const j=i%7,n=i-j+(j+1)%7;
    return [i,n,n+7,i+7];
  });
  mesh(['#758d5a','#839863','#657f5a'][index%3],points,sides);
}
[...landscaping.trees,...planted.flatMap(p=>p.trees)].forEach(tree);

for (const o of landscaping.objects) {
  if (['grill','scianka'].includes(o.kind)) prism('#746855',o.ring,o.height);
  if (o.kind==='sauna') {
    const point=placed(o.center,o.angleDeg*Math.PI/180),h=2,peak=h+o.d/2,w=o.w/2,d=o.d/2;
    const footprint=[[-w,-d],[w,-d],[w,d],[-w,d]].map(([x,y])=>point(x,y,0).slice(0,2));
    prism('#a74837',footprint,h);
    const roof=[[-w,-d,h],[w,-d,h],[w,0,peak],[-w,0,peak],[-w,d,h],[w,d,h]];
    mesh('#a33428',roof.map(p=>point(...p)),[[0,1,2,3],[3,2,5,4],[0,3,4],[1,5,2]]);
    mesh(colors.glass,[[-1,d+.02,.4],[1,d+.02,.4],[1,d+.02,1.8],[-1,d+.02,1.8]].map(p=>point(...p)),[[0,1,2,3]]);
  }
  if (o.kind==='balia'||o.kind==='trampolina') {
    prism(o.kind==='balia'?'#977453':'#4a504e',circular(o.center,o.w/2),o.kind==='balia'?o.height:.045);
    if (o.kind==='balia') flat('#78a6a4',circular(o.center,o.w*.43),o.height+.025);
  }
  if(o.kind==='chair') {
    const angle=o.angleDeg*Math.PI/180, c=Math.cos(angle), s=Math.sin(angle);
    const ring=o.ring || [[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>
      [o.center[0]+u*o.w*c/2-v*o.d*s/2,o.center[1]+u*o.w*s/2+v*o.d*c/2]);
    prism('#a29273',ring,o.height*.58,.22);
  }
  if(['hustawka','drabinka','drazki','siatka'].includes(o.kind)) {
    const corners=openRing(o.ring);
    for(const pt of corners) prism('#857052',circular(pt,.055,4),o.height);
    for(const [a,b] of [[0,1],[2,3]]) mesh('#887456',
      [[...corners[a],o.height],[...corners[b],o.height],[...corners[b],o.height-.1],[...corners[a],o.height-.1]],[[0,1,2,3]]);
  }
}
prism('#b1c9bd',greenhouse191Spec.ring,greenhouse191Spec.eaveH);
const gh=openRing(greenhouse191Spec.ring), top=greenhouse191Spec.eaveH, ridge=greenhouse191Spec.ridgeH;
const mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2,ridge];
mesh('#9ebcb1',[...gh.map(p=>[...p,top]),mid(gh[0],gh[3]),mid(gh[1],gh[2])],
  [[0,1,5,4],[4,5,2,3],[0,4,3],[1,2,5]]);
prism('#786b4f',compost191Spec.footprint,compost191Spec.height);

function placed(position,angle) {
  const c=Math.cos(angle),s=Math.sin(angle);
  return (x,y,z)=>[position[0]+x*c-y*s,position[1]+x*s+y*c,(position[2]||0)+z];
}

function car(position, angle, length, width, height, paint) {
  const point=placed(position,angle);
  const corners=(x0,x1,halfWidth,z)=>[[x0,-halfWidth,z],[x1,-halfWidth,z],[x1,halfWidth,z],[x0,halfWidth,z]];
  const hull=(a,b,color)=>mesh(color,[...a,...b].map(p=>point(...p)),[[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7],[4,5,6,7]]);
  const body=corners(-length*.50,length*.50,width*.49,height*.54);
  hull(corners(-length*.46,length*.47,width*.45,.20),body,paint);
  const windows=corners(-length*.37,length*.28,width*.47,height*.55);
  const roof=corners(-length*.30,length*.12,width*.40,height*.96);
  hull(windows,roof,'#52656b');
  hull(roof,corners(-length*.29,length*.11,width*.39,height),paint);
  for (const x of [-length*.31,length*.31]) for(const sign of [-1,1]) {
    const ring=circular([x,.32],.32,8);
    mesh('#353936',ring.map(([u,z])=>point(u,sign*width*.50,z)),[[0,1,2,3,4,5,6,7]]);
  }
}
const carPaint={'car-190-0':'#6e8f96','car-road-190':'#465f77','car-road-191':'#c7b287'};
for(const p of neighbors.cars.filter(p=>p.id!=='car-191-0')) {
  const size=neighbors.vehicleTypes[p.kind];
  car(p.position,p.angleRad,size.length,size.width,size.height,carPaint[p.id]);
}
const yaris=point191(5.05,3.55), yarisDoor=point191(5.05,0);
car([...yaris,.008],Math.atan2(yarisDoor[1]-yaris[1],yarisDoor[0]-yaris[0]),3.95,2.075574,1.678121,'#d4d7ce');
for(const v of literal('interiorData').garageFitout.vehicles.filter(v=>v.location==='podjazd')) {
  const [x,y,z]=v.center, a=v.headingDeg*Math.PI/180;
  const center=iconPlanPoint(icon.metadata,x,y,z),nose=iconPlanPoint(icon.metadata,x-Math.sin(a),y+Math.cos(a),z);
  car(center,Math.atan2(nose[1]-center[1],nose[0]-center[0]),v.length,v.bodyWidth,v.height,v.paintHex);
}

const waste=runInNewContext(between('const binShelterEdge =', 'function binShelterTools(') +
  between('const width = 1.20, depth = .64, front =', 'function addCompostChambers(') +
  '\n;({binCollectionLayout,binShelterPoint,compost193})');
const b=waste.binCollectionLayout, half=b.overallWidth/2;
prism('#454d4e',[[-half,b.frontInset],[half,b.frontInset],[half,b.rear],[-half,b.rear]]
  .map(pt=>waste.binShelterPoint(...pt)),b.height);
prism('#85765c',waste.compost193.footprint,waste.compost193.height);

const rain=runInNewContext(between('const rainGardenSections193=', 'const rainGardenShrubs193=')+
  '\nrainGarden193.ring');
flat('#889579',rain.map(([x,y])=>iconPlanPoint(icon.metadata,x,y,0).slice(0,2)),.07);

const framePoints=extent.map(p=>p.map(round));
const focus={all:[(bounds[0]+bounds[2])/2,(bounds[1]+bounds[3])/2,1.4],garden:[...neighbors.sharedCenter,1]};
for (const [id] of parcels) focus[id]=[...neighbors.focus[id],2.5];
for (const key of Object.keys(focus)) focus[key]=focus[key].map(round);
const meshes=[...materials.values()].map(({color,positions,indices})=>({color,positions,indices}));
const json=JSON.stringify({version:1,meshes,focus,bounds,framePoints})+'\n';
writeFileSync(new URL('overview-scene.json',dir),json);
console.log(meshes.length,'materials,',meshes.reduce((sum,m)=>sum+m.indices.length/3,0),
  'triangles,',Buffer.byteLength(json),'bytes,',gzipSync(json).length,'bytes gzip');
