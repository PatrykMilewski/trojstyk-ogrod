// Split the already triangulated ground, preserving the holes cut for the houses and installations.
function splitMapTiles(THREE, flat, bounds, columns, rows, fractionX, fractionY) {
  const pos = flat.attributes.position;
  const [west, south, east, north] = bounds;
  const width = (east - west) * fractionX, height = (north - south) * fractionY;
  const tiles = new Map();
  function clip(points, axis, edge, sign) {
    const result = [];
    for (let i = 0; i < points.length; i++) {
      const a = points[(i + points.length - 1) % points.length], b = points[i];
      const da = sign * (a[axis] - edge), db = sign * (b[axis] - edge);
      if ((da < 0) !== (db < 0)) {
        const f = da / (da - db);
        result.push([a[0] + f * (b[0] - a[0]), a[1] + f * (b[1] - a[1])]);
      }
      if (db >= 0) result.push(b);
    }
    return result;
  }
  for (let i = 0; i < flat.index.count; i += 3) {
    const tri = [0,1,2].map(n => { const j = flat.index.getX(i+n); return [pos.getX(j),pos.getY(j)]; });
    const xs = tri.map(p => (p[0] - west) / width), ys = tri.map(p => (north - p[1]) / height);
    for (let y = Math.max(0, Math.floor(Math.min(...ys))); y <= Math.min(rows-1, Math.floor(Math.max(...ys))); y++) {
      const top = north-y*height, bottom = Math.max(south, top-height);
      const strip = clip(clip(tri, 1, bottom, 1), 1, top, -1);
      for (let x = Math.max(0, Math.floor(Math.min(...xs))); x <= Math.min(columns-1, Math.floor(Math.max(...xs))); x++) {
        const left = west+x*width, right = Math.min(east, left+width);
        const ring = clip(clip(strip, 0, left, 1), 0, right, -1);
        if (ring.length < 3) continue;
        const key = x + '-' + y;
        if (!tiles.has(key)) tiles.set(key, {key, bounds:[left,bottom,right,top], positions:[], uv:[], indices:[]});
        const tile = tiles.get(key), offset = tile.positions.length/3;
        for (const [px,py] of ring) {
          tile.positions.push(px,py,0);
          tile.uv.push((px-west)/(east-west),(py-south)/(north-south));
        }
        for (let n=1;n+1<ring.length;n++) tile.indices.push(offset,offset+n,offset+n+1);
      }
    }
  }
  return [...tiles.values()].map(({key,bounds,positions,uv,indices}) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    geometry.setIndex(indices); geometry.computeVertexNormals();
    return {key,bounds,flat:geometry};
  });
}

function createMapTiles(THREE, terrain, exclusions, designParcel, data, requestDraw) {
  const cache = new Map(), layers = [], textures = new Map();
  const frustum = new THREE.Frustum(), matrix = new THREE.Matrix4();
  const ortho = data.orthoTiles;
  function parts(bounds, footprint) {
    const key = bounds.join(',');
    if (!cache.has(footprint)) cache.set(footprint,new Map());
    const grids = cache.get(footprint);
    if (grids.has(key)) return grids.get(key);
    const flat = footprint ? mapGroundGeometry(THREE,bounds,[footprint],designParcel)
      : mapGroundGeometry(THREE,bounds,designParcel ? [...exclusions,designParcel] : exclusions);
    const imagery = ortho && key === data.orthoBounds.join(',');
    const fx = imagery ? ortho.size/ortho.width : 1/Math.max(1,Math.ceil((bounds[2]-bounds[0])/64));
    const fy = imagery ? ortho.size/ortho.height : 1/Math.max(1,Math.ceil((bounds[3]-bounds[1])/64));
    const result = splitMapTiles(THREE,flat,bounds,Math.ceil(1/fx),Math.ceil(1/fy),fx,fy);
    flat.dispose();
    for (const part of result) {
      const [x,y,r,t] = part.bounds, range = terrain?.range;
      const low = range ? Math.min(0,range[0]-terrain.datum)-1 : -1;
      const high = range ? Math.max(0,range[1]-terrain.datum)+1 : 1;
      part.box = new THREE.Box3(new THREE.Vector3(x,y,low),new THREE.Vector3(r,t,high));
    }
    grids.set(key,result);
    return result;
  }
  function attach(layer, parent, tiles) {
    parent.clear();
    for (const tile of tiles) {
      const mesh = new THREE.Mesh(tile.geometry || tile.flat,layer.material);
      mesh.name='map-overlay'; mesh.receiveShadow=!layer.transparent;
      mesh.userData.mapTile=tile.key;
      parent.add(mesh);
      layer.entries.push({mesh,tile});
    }
  }
  function add(name, bounds, z, material, transparent=false) {
    const root=new THREE.Group(), patch=new THREE.Group();
    root.name=name; root.position.z=z; patch.name='design-parcel-map';
    const layer={root,patch,bounds,material,transparent,entries:[]};
    attach(layer,root,parts(bounds,null));
    root.add(patch);
    layer.baseCount=layer.entries.length;
    layers.push(layer);
    return layer;
  }
  function setParcelFootprint(footprint) {
    for (const layer of layers) {
      layer.entries.length=layer.baseCount;
      attach(layer,layer.patch,parts(layer.bounds,footprint));
    }
  }
  let pendingTextures=0, frame=0;
  function detailedMaterial(layer,tile) {
    const cached=textures.get(tile.key);
    if (cached?.retryAfter && Date.now() >= cached.retryAfter) textures.delete(tile.key);
    if (!textures.has(tile.key)) {
      if (pendingTextures>=4) return layer.material;
      const entry={};
      pendingTextures++;
      textures.set(tile.key,entry);
      mapTexture(THREE,ortho.prefix+tile.key+'.jpg').then(texture=>{
        const [l,b,r,t]=tile.bounds,[w,s,e,n]=layer.bounds;
        texture.repeat.set((e-w)/(r-l),(n-s)/(t-b));
        texture.offset.set((w-l)/(r-l),(s-b)/(t-b));
        entry.material=layer.material.clone(); entry.material.map=texture;
      }).catch(()=>{entry.retryAfter=Date.now()+15000;}).finally(()=>{pendingTextures--;requestDraw();});
    }
    const entry=textures.get(tile.key);
    entry.frame=frame;
    return entry.material || layer.material;
  }
  function evictUnusedTextures() {
    if (textures.size<=18) return;
    const unused=[...textures].filter(([,entry])=>entry.material && entry.frame!==frame)
      .sort((a,b)=>a[1].frame-b[1].frame);
    for(const [key,entry] of unused) {
      if(textures.size<=18) break;
      for(const layer of layers) for(const {mesh} of layer.entries)
        if(mesh.material===entry.material) mesh.material=layer.material;
      entry.material.map.dispose(); entry.material.dispose(); textures.delete(key);
    }
  }
  function updateCamera(camera, viewportHeight) {
    frame++;
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    const height=camera.isOrthographicCamera?(camera.top-camera.bottom)/camera.zoom:0;
    const useTiles=ortho && viewportHeight/Math.max(.01,height) > ortho.previewWidth/(data.orthoBounds[2]-data.orthoBounds[0]);
    for (const layer of layers) {
      if (!layer.root.visible) continue;
      for (const {mesh,tile} of layer.entries) {
        if (!frustum.intersectsBox(tile.box)) continue;
        if (!tile.geometry && terrain) tile.geometry=terrain.drape(tile.flat);
        mesh.geometry=tile.geometry || tile.flat;
        if (layer.name==='ortho') {
          const distance=tile.box.distanceToPoint(camera.position);
          const pixelsPerMetre=camera.isPerspectiveCamera
            ? viewportHeight/(2*Math.tan(camera.fov*Math.PI/360)*Math.max(1,distance)) : Infinity;
          const detailed=useTiles && pixelsPerMetre>ortho.previewWidth/(data.orthoBounds[2]-data.orthoBounds[0]);
          mesh.material=detailed?detailedMaterial(layer,tile):layer.material;
        }
      }
    }
    evictUnusedTextures();
  }
  return {add,setParcelFootprint,updateCamera};
}
