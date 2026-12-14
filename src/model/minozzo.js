// Dimensions in metres from Beliani's MINOZZO product drawing. The seat platform is 32 cm high.
const minozzoPieces = [
  {name:'bench', x:11.60, y:15.94, angle:0, width:1.43, depth:.72, height:.83},
  {name:'chair-left', x:10.34, y:14.75, angle:Math.PI/2, width:1, depth:.78, height:.83},
  {name:'chair-right', x:12.86, y:14.75, angle:-Math.PI/2, width:1, depth:.78, height:.83},
  {name:'table', x:11.60, y:14.90, angle:0, width:1, depth:.60, height:.32},
];

function minozzoMaterials(THREE) {
  const standard = properties => new THREE.MeshStandardMaterial(properties);
  const size=128, pixels=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++) {
    const u=2*Math.PI*x/size, v=2*Math.PI*y/size;
    const grain=Math.sin(v*9+1.5*Math.sin(u)+.65*Math.sin(2*u-v));
    const streak=4*Math.sin(28*v+2.4*Math.sin(u+v)) + 6*grain + 3*Math.sin(5*v-u);
    const i=(y*size+x)*4;
    pixels.set([191+streak,151+streak,111+streak,255],i);
  }
  const grain=new THREE.DataTexture(pixels,size,size);
  grain.colorSpace=THREE.SRGBColorSpace;
  grain.wrapS=grain.wrapT=THREE.RepeatWrapping;
  grain.magFilter=THREE.LinearFilter;grain.minFilter=THREE.LinearMipmapLinearFilter;
  grain.generateMipmaps=true;grain.needsUpdate=true;
  return {
    wood:standard({name:'Olejowana akacja MINOZZO',map:grain,roughness:.56}),
    metal:standard({name:'Czarne aluminium MINOZZO',color:'#29282a',roughness:.51,metalness:.58}),
    olive:standard({name:'Oliwkowa tapicerka MINOZZO',color:'#77733d',roughness:.96}),
  };
}

function minozzoMesh(THREE, group, geometry, material, x=0, y=0, z=0) {
  const mesh=new THREE.Mesh(geometry,material);
  mesh.castShadow=mesh.receiveShadow=true;
  mesh.position.set(x,y,z);
  group.add(mesh);
  return mesh;
}

function minozzoPlatform(THREE, group, materials, width, depth, centerY) {
  const w=width/2, d=depth/2, r=.082, iw=w-.016, id=d-.016, radius=r-.016;
  function roundedOutline(path,x,y,corner) {
    path.moveTo(-x+corner,-y);
    for(const [cx,cy,angle] of [[x-corner,-y+corner,-Math.PI/2],[x-corner,y-corner,0],
      [-x+corner,y-corner,Math.PI/2],[-x+corner,-y+corner,Math.PI]])
      path.absarc(cx,cy,corner,angle,angle+Math.PI/2,false);
    path.closePath();
    return path;
  }
  const rim=roundedOutline(new THREE.Shape(),w,d,r);
  rim.holes.push(roundedOutline(new THREE.Path(),iw,id,radius));
  const extrude=(outline,h)=>new THREE.ExtrudeGeometry(outline,{depth:h,bevelEnabled:false,curveSegments:8});
  minozzoMesh(THREE,group,extrude(rim,.04),materials.metal,0,centerY,.28);
  const count=Math.round(2*id/.073);
  const halfWidth=y=>iw-radius+Math.sqrt(Math.max(0,radius**2-Math.max(0,Math.abs(y)-id+radius)**2));
  for(let i=0;i<count;i++) {
    const y0=-id+i*(2*id/count)+.002, y1=-id+(i+1)*(2*id/count)-.002;
    const outline=new THREE.Shape(), edge=[];
    for(let j=0;j<=10;j++){const y=y0+(y1-y0)*j/10;edge.push([halfWidth(y),y]);}
    outline.moveTo(...edge[0]);
    for(const point of edge.slice(1))outline.lineTo(...point);
    for(const [x,y] of edge.reverse())outline.lineTo(-x,y);
    outline.closePath();
    const board=extrude(outline,.014),{uv,position}=board.attributes;
    for(let j=0;j<uv.count;j++)uv.setXY(j,position.getX(j)*1.5+i*.34,position.getY(j)*2.4+i*.27);
    // Flush slats fill the inset of the black perimeter frame.
    minozzoMesh(THREE,group,board,materials.wood,0,centerY,.306);
  }
}

function minozzoLegs(THREE,group,metal,width,depth,centerY) {
  const footX=(width-.18)/2,footY=(depth-.13)/2;
  for(const side of [-1,1]) {
    const y=centerY+side*footY, v=(x,z)=>new THREE.Vector3(x,y,z);
    const path=new THREE.CurvePath();
    path.add(new THREE.LineCurve3(v(-footX,.01),v(-footX+.054,.218)));
    path.add(new THREE.QuadraticBezierCurve3(v(-footX+.054,.218),v(-footX+.072,.283),v(-footX+.158,.283)));
    path.add(new THREE.LineCurve3(v(-footX+.158,.283),v(footX-.158,.283)));
    path.add(new THREE.QuadraticBezierCurve3(v(footX-.158,.283),v(footX-.072,.283),v(footX-.054,.218)));
    path.add(new THREE.LineCurve3(v(footX-.054,.218),v(footX,.01)));
    minozzoMesh(THREE,group,new THREE.TubeGeometry(path,42,.014,10,false),metal);
    for(const x of [-footX,footX])
      minozzoMesh(THREE,group,new THREE.CylinderGeometry(.014,.015,.012,12).rotateX(Math.PI/2),metal,x,y,.006);
  }
}

function minozzoCushion(THREE,width,depth,height) {
  const geometry=new THREE.BoxGeometry(width,depth,height,20,16,12);
  const {position,normal}=geometry.attributes, radius=.043;
  const p=new THREE.Vector3(), c=new THREE.Vector3(), n=new THREE.Vector3();
  const limits=new THREE.Vector3(width/2-radius,depth/2-radius,height/2-radius), low=limits.clone().negate();
  for(let i=0;i<position.count;i++) {
    p.fromBufferAttribute(position,i);c.copy(p).clamp(low,limits);
    n.copy(p).sub(c).normalize();p.copy(c).addScaledVector(n,radius);
    position.setXYZ(i,p.x,p.y,p.z);normal.setXYZ(i,n.x,n.y,n.z);
  }
  return geometry;
}

function minozzoSeating(THREE,group,piece,materials) {
  const bench=piece.name==='bench', d=piece.depth, deckDepth=bench?d:.68;
  const centerY=(deckDepth-d)/2;
  minozzoPlatform(THREE,group,materials,piece.width,deckDepth,centerY);
  minozzoLegs(THREE,group,materials.metal,piece.width,deckDepth,centerY);
  const back=minozzoCushion(THREE,.64,.12,.40).rotateX(-.20);
  back.computeBoundingBox();
  const backY=d/2-back.boundingBox.max.y, backZ=piece.height-back.boundingBox.max.z;
  const seat=minozzoCushion(THREE,.64,.56,.12);
  for(const x of bench?[-.321,.321]:[piece.name==='chair-left'?.058:-.058]) {
    minozzoMesh(THREE,group,seat,materials.olive,x,-d/2+.30,.38);
    minozzoMesh(THREE,group,back,materials.olive,x,backY,backZ);
    for(const dx of [-.20,.20]) {
      const a=new THREE.Vector3(x+dx,centerY+deckDepth/2-.066,.31);
      const b=new THREE.Vector3(x+dx,backY+.035,.69);
      const support=new THREE.LineCurve3(a,b);
      minozzoMesh(THREE,group,new THREE.TubeGeometry(support,1,.012,8,false),materials.metal);
    }
  }
}

export function createMinozzoSet(THREE,terraceZ=-.02) {
  const group=new THREE.Group(), obstacles=[], materials=minozzoMaterials(THREE);
  group.name='minozzo-terrace-set';group.position.z=terraceZ;
  for(const piece of minozzoPieces) {
    const item=new THREE.Group();
    item.name='minozzo-'+piece.name;item.position.set(piece.x,piece.y,0);item.rotation.z=piece.angle;group.add(item);
    if(piece.name==='table') {
      minozzoPlatform(THREE,item,materials,piece.width,piece.depth,0);
      minozzoLegs(THREE,item,materials.metal,piece.width,piece.depth,0);
    } else minozzoSeating(THREE,item,piece,materials);
    item.updateMatrix();
    const ring=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,y])=>{
      const p=new THREE.Vector3(x*piece.width/2,y*piece.depth/2,0).applyMatrix4(item.matrix);
      return [p.x,p.y];
    });
    obstacles.push({id:item.name,ring,minZ:terraceZ,maxZ:terraceZ+piece.height});
  }
  return {group,obstacles};
}
