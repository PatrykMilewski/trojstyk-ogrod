const roofWindowEpsilon = 1e-8;
const roofWindowCross = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
const roofWindowMix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

// A05 centres before mirroring. Keep the low reveals just inside the 50 cm finished wall.
const iconRoofWindowSchedule = [
  ['1.1', 'right', 7.22, 1.71],
  ['1.2', 'left', 1.07, 4.69],
  ['1.3', 'left', 1.07, 7.10],
  ['1.3', 'left', 1.07, 8.00],
  ['1.3', 'left', 1.07, 8.90],
  ['1.5', 'cross', 8.27, 5.48],
  ['1.6', 'cross', 10.43, 5.48],
  ['1.7', 'cross', 12.91, 5.48],
];

export function iconPlanPoint({matrix, translation, dimensions}, x, y, z) {
  const u = dimensions.width - x;
  return [
    translation[0] + matrix[0][0] * u + matrix[0][1] * y,
    translation[1] + matrix[1][0] * u + matrix[1][1] * y,
    z,
  ];
}

function iconRoofWindows(metadata) {
  const [[ux, vx], [uy, vy]] = metadata.matrix;
  const reverseFace = ux * vy - uy * vx > 0;
  const slope = (8.3 - 4.07) / 4.25;
  const widthM = .78, heightM = 1.60;
  const halfRun = heightM / Math.hypot(1, slope) / 2;
  return iconRoofWindowSchedule.map(([roomId, face, x, y], i) => {
    const vertices = [[-1,-1],[1,-1],[1,1],[-1,1]].map(([along, across]) => {
      const u = x + (face === 'cross' ? along * widthM / 2 : across * halfRun);
      const v = y + (face === 'cross' ? across * halfRun : along * widthM / 2);
      const run = face === 'cross' ? v - 4.21 : face === 'left' ? u : 8.5 - u;
      return iconPlanPoint(metadata, u, v, 4.07 + run * slope + .045);
    });
    const number = i - iconRoofWindowSchedule.findIndex(([id]) => id === roomId) + 1;
    return {id: `icon-rooflight-${roomId}-${number}`, parcel: '193', roomId,
      localCenter: [x,y], widthM, heightM, vertices: reverseFace ? [vertices[0], ...vertices.slice(1).reverse()] : vertices};
  });
}

export function roofWindowOpenings(house, neighbors) {
  const openings = neighbors.houses.flatMap(model => model.meshes
    .filter(part => /rooflight/.test(part.id) && part.material === 'glass')
    .map(part => ({id: part.id, parcel: model.parcel, vertices: part.vertices.map(p => [...p])})));
  openings.push(...iconRoofWindows(house.metadata));
  return openings.map(opening => {
    const ring = opening.vertices.map(p => p.slice(0,2));
    const area = ring.reduce((sum,a,i) => {const b=ring[(i+1)%ring.length];return sum+a[0]*b[1]-b[0]*a[1];},0);
    if (area < 0) ring.reverse();
    const lengths = opening.vertices.map((a,i) => Math.hypot(...a.map((v,k) => v-opening.vertices[(i+1)%4][k])));
    return {...opening,ring,center:opening.vertices[0].map((_,k)=>opening.vertices.reduce((sum,p)=>sum+p[k],0)/4),
      widthM:opening.widthM || Math.min(...lengths),heightM:opening.heightM || Math.max(...lengths)};
  });
}

function roofWindowHalfPlane(polygon, distance, inside) {
  const result=[];
  for(let i=0;i<polygon.length;i++) {
    const p=polygon[i],q=polygon[(i+1)%polygon.length],dp=distance(p),dq=distance(q);
    const pin=inside?dp>=-roofWindowEpsilon:dp<=roofWindowEpsilon;
    const qin=inside?dq>=-roofWindowEpsilon:dq<=roofWindowEpsilon;
    if(pin)result.push(p);
    if(pin!==qin)result.push(roofWindowMix(p,q,dp/(dp-dq)));
  }
  return result;
}

function roofWindowSubtract(polygon, {ring,minZ}) {
  if(minZ!==undefined&&polygon.every(p=>p[2]<minZ))return [polygon];
  let remainder=polygon;const outside=[];
  for(let i=0;i<ring.length&&remainder.length>=3;i++) {
    const a=ring[i],b=ring[(i+1)%ring.length],distance=p=>roofWindowCross(a,b,p);
    const piece=roofWindowHalfPlane(remainder,distance,false);
    if(piece.length>=3)outside.push(piece);
    remainder=roofWindowHalfPlane(remainder,distance,true);
  }
  if(minZ!==undefined&&remainder.length>=3){
    const below=roofWindowHalfPlane(remainder,p=>p[2]-minZ,false);
    if(below.length>=3)outside.push(below);
  }
  return outside;
}

export function cutRoofGeometry(THREE, geometry, openings, localToWorld) {
  const positions=geometry.attributes.position,index=geometry.index,triangles=[];
  const count=index?index.count:positions.count;
  for(let i=0;i<count;i+=3) {
    const triangle=[];
    for(let j=0;j<3;j++) {
      const point=new THREE.Vector3().fromBufferAttribute(positions,index?index.getX(i+j):i+j);
      if(localToWorld)point.applyMatrix4(localToWorld);
      triangle.push(point.toArray());
    }
    let pieces=[triangle];
    for(const opening of openings)pieces=pieces.flatMap(piece=>roofWindowSubtract(piece,opening));
    for(const piece of pieces)for(let j=1;j<piece.length-1;j++)triangles.push(piece[0],piece[j],piece[j+1]);
  }
  const inverse=localToWorld?.clone().invert();
  const vertices=triangles.flatMap(p=>inverse?new THREE.Vector3(...p).applyMatrix4(inverse).toArray():p);
  const cut=new THREE.BufferGeometry();cut.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  cut.computeVertexNormals();return cut;
}

export function clipRoofSeam(points, openings) {
  const segments=[];
  for(let i=1;i<points.length;i++) {
    let pieces=[[points[i-1],points[i]]];
    for(const {ring} of openings)pieces=pieces.flatMap(([a,b])=>{
      let lo=0,hi=1;
      for(let j=0;j<ring.length;j++) {
        const da=roofWindowCross(ring[j],ring[(j+1)%ring.length],a),db=roofWindowCross(ring[j],ring[(j+1)%ring.length],b);
        if(da<0&&db<0)return [[a,b]];
        if(da<0)lo=Math.max(lo,da/(da-db));
        if(db<0)hi=Math.min(hi,da/(da-db));
      }
      if(lo>=hi)return [[a,b]];
      return [...(lo>0?[[a,roofWindowMix(a,b,lo)]]:[]),...(hi<1?[[roofWindowMix(a,b,hi),b]]:[])];
    });
    segments.push(...pieces);
  }
  return segments;
}

export function createRoofWindowGlazing(THREE, opening) {
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(opening.vertices.flat(),3));
  geometry.setIndex([0,1,2,0,2,3]);geometry.computeVertexNormals();
  const material=new THREE.MeshStandardMaterial({color:'#92b4bf',transparent:true,opacity:.2,roughness:.12,metalness:0,side:THREE.DoubleSide,depthWrite:false});
  const mesh=new THREE.Mesh(geometry,material);mesh.name=opening.id;mesh.castShadow=false;mesh.receiveShadow=false;
  mesh.userData={kind:'roof-window',parcel:opening.parcel,widthM:opening.widthM,heightM:opening.heightM,transmitsDirectSun:true};
  if(opening.parcel==='193'){
    // The 45° plaster line passes +3.98 m at the finished knee wall, 0.50 m inboard.
    const lining=opening.vertices.map(([x,y,z])=>[x,y,3.98-.50+(z-.045-4.07)*4.25/(8.30-4.07)]);
    const vertices=[];
    for(let i=0;i<4;i++){
      const j=(i+1)%4,a=opening.vertices[i],b=opening.vertices[j];
      vertices.push(...a,...b,...lining[j],...a,...lining[j],...lining[i]);
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geometry.computeVertexNormals();
    const reveal=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color:'#ede8df',roughness:.9,side:THREE.DoubleSide}));
    reveal.name=opening.id+'-reveal';reveal.castShadow=true;reveal.receiveShadow=true;mesh.add(reveal);
  }
  return mesh;
}

function roofScreenFabric193(THREE) {
  const size = 8, pixels = new Uint8Array(size*size*4);
  for (let y=0; y<size; y++) for (let x=0; x<size; x++) {
    const coverage = x<4 && y<4 ? 0 : (x%4===0 || y%4===0 ? 205 : 255);
    const i = 4*(x+y*size);
    pixels.fill(coverage,i,i+4);
  }
  const weave = new THREE.DataTexture(pixels,size,size);
  weave.wrapS = weave.wrapT = THREE.RepeatWrapping;
  weave.magFilter = THREE.LinearFilter;
  weave.minFilter = THREE.LinearMipmapLinearFilter;
  weave.generateMipmaps = weave.needsUpdate = true;
  return new THREE.MeshStandardMaterial({
    name:'Exterior solar mesh',color:'#343a3e',roughness:.89,alphaMap:weave,alphaTest:.1,
    transparent:true,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true
  });
}

function roofBlindFrame193(THREE, opening, exterior) {
  const corners = opening.vertices.map(p => new THREE.Vector3(...p)).sort((a, b) => b.z - a.z);
  const head = corners[0].clone().lerp(corners[1], .5);
  const foot = corners[2].clone().lerp(corners[3], .5);
  const width = corners[0].distanceTo(corners[1]), length = head.distanceTo(foot);
  const downhill = foot.sub(head).normalize();
  const across = downhill.clone().cross(new THREE.Vector3(0, 0, 1)).normalize();
  const normal = across.clone().cross(downhill);
  const group = new THREE.Group();
  group.name = opening.id + (exterior ? '-screen' : '-blind');
  const kind = exterior ? 'exterior-screen' : 'blackout-blind';
  group.userData = {kind, openingId: opening.id, roomId: opening.roomId, extension: 0};
  group.position.copy(head);
  if (exterior) group.position.addScaledVector(normal,.045);
  else group.position.z -= .073;
  group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(across, downhill, normal));
  return {group,width,length};
}

function roofBlindAssembly(THREE, opening, unitBox, {aluminium,textile,exterior}) {
  const {group,width,length} = roofBlindFrame193(THREE,opening,exterior);
  function part(name, x, y, z, w, h, depth, material = aluminium) {
    const mesh = new THREE.Mesh(depth ? unitBox : new THREE.PlaneGeometry(1,1),material);
    mesh.name = group.name + '-' + name;
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, depth || 1);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  }

  part('cassette', 0, .031, exterior ? .012 : 0, width, .074, .054);
  for (const sign of [-1, 1]) {
    part(sign < 0 ? 'left-track' : 'right-track', sign * (width / 2 - .010), length / 2, 0, .020, length, .027);
  }
  const sheet = part('fabric', 0, 0, .002, width - .019, 1, exterior ? 0 : .0014, textile);
  const bar = part('bottom-bar', 0, 0, exterior ? 0 : -.006, width - .018, .027, .023);
  const grip = exterior ? null : part('grip', 0, 0, -.022, .115, .018, .013);
  function position(extension) {
    group.userData.extension = extension;
    const exposed = (length - .059) * extension;
    sheet.visible = exposed > 0;
    sheet.scale.y = exposed;
    sheet.position.y = .054 + exposed / 2;
    bar.position.y = .058 + exposed;
    if (grip) grip.position.y = bar.position.y;
    if (exterior) {
      const uv = sheet.geometry.attributes.uv, pitch = .0016;
      for (let i=0; i<uv.count; i++) uv.setXY(i, (i%2)*sheet.scale.x/pitch, i<2 ? 0 : exposed/pitch);
      uv.needsUpdate = true;
    }
  }
  position(0);
  return {group, position};
}

function roofShadeTargets193(THREE, scene, openings) {
  const inner = {
    aluminium:new THREE.MeshStandardMaterial({name:'Satin aluminium blind profiles',color:'#b3ada3',metalness:.48,roughness:.43}),
    textile:new THREE.MeshStandardMaterial({name:'Opaque linen-coloured blackout fabric',color:'#c4b8a4',roughness:.98})
  };
  const outer = {
    aluminium:new THREE.MeshStandardMaterial({color:'#262b30',metalness:.38,roughness:.48}),
    textile:roofScreenFabric193(THREE),exterior:true
  };
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const handles = new Map(), reveals = [];
  for (const opening of openings.filter(o => o.parcel === '193')) {
    const glass = scene.getObjectByName(opening.id);
    const blind = roofBlindAssembly(THREE,opening,unitBox,inner);
    const screen = roofBlindAssembly(THREE,opening,unitBox,outer);
    glass.add(blind.group,screen.group);
    handles.set(glass, screen);
    handles.set(screen.group, screen);
    handles.set(blind.group, blind);
    reveals.push(glass.getObjectByName(opening.id + '-reveal'));
  }
  return {handles,reveals};
}

export function createRoofBlinds193(THREE, scene, openings, makePicker) {
  const {handles,reveals} = roofShadeTargets193(THREE,scene,openings);
  const pick = makePicker([...handles.keys(), ...reveals]);
  const moving = new Map();
  function update(now) {
    let changed = false;
    for (const [blind, {from, target, start}] of moving) {
      const travel = Math.max(0, now - start) / 650;
      const extension = from + Math.sign(target - from) * Math.min(travel, Math.abs(target - from));
      blind.position(extension);
      if (travel >= Math.abs(target - from)) moving.delete(blind);
      changed = true;
    }
    return changed;
  }
  function toggleAt(ndc, camera) {
    const blind = handles.get(pick(ndc, camera));
    if (!blind) return false;
    const now = performance.now();
    const target = 1 - (moving.get(blind)?.target ?? blind.group.userData.extension);
    update(now);
    moving.set(blind, {from: blind.group.userData.extension, target, start: now});
    return true;
  }
  return {toggleAt, update};
}
