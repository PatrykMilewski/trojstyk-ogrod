function mapTexture(THREE, url) {
  return new Promise((resolve, reject) => {
    new THREE.TextureLoader().load(url, texture => {
      texture.colorSpace = THREE.SRGBColorSpace;
      resolve(texture);
    }, undefined, reject);
  });
}

function utilityCircle(THREE, scene, center, radius, terrain) {
  const segments = terrain ? Math.ceil(2*Math.PI*radius/.75) : 128;
  const points = Array.from({length: segments+1}, (_, i) => {
    const a = i/segments*Math.PI*2, x=center[0]+Math.cos(a)*radius, y=center[1]+Math.sin(a)*radius;
    return new THREE.Vector3(x, y, .16+(terrain ? terrain.z(x,y) : 0));
  });
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),
    new THREE.LineDashedMaterial({color: '#884d77', dashSize: 1.8, gapSize: 1.2}));
  line.computeLineDistances();
  line.name = 'utilities-150m-boundary';
  scene.add(line);
  return line;
}

function mapControls(container, apply, focus, metadata) {
  container.innerHTML = `<h2>Mapy otoczenia</h2>
    <label class="map-select">Podkład<select id="map-background"><option value="ortho">Ortofotomapa GUGiK</option><option value="height">Wysokości NMT — barwy</option><option value="none">Bez podkładu</option></select></label>
    <div class="map-checks"><label><input id="map-water" type="checkbox"> <span class="water-key">Woda</span></label><label><input id="map-electricity" type="checkbox"> <span class="electricity-key">Prąd</span></label></div>
    <p class="map-note">Media: urzędowy obraz WMS, promień 150 m od styku działek. Brak linii nie potwierdza braku sieci. Linie nie oznaczają głębokości przewodów.</p>
    <div id="height-key" hidden><span class="height-gradient"></span><span id="height-range"></span><p class="map-note">Barwy pokazują pomierzone wysokości gruntu na obszarze mapy. Siatka NMT ma rozdzielczość 1 m. W modelu cztery działki centralne i podstawy domów zachowują poziom.</p></div>
    <button id="map-focus" type="button">Pokaż otoczenie 150 m</button>
    <p class="map-note">Ortofotomapa GUGiK. Zdjęcia w centrum i na wschodzie pochodzą z 8 września 2024 r., a na zachodzie z 23 kwietnia 2023 r. Cienie na zdjęciu są stałe. Dane o sieciach udostępnia Starosta Kartuski. <a href="map-sources.json" target="_blank" rel="noopener">Źródła i daty danych</a>.</p>`;
  const background = container.querySelector('#map-background');
  const water = container.querySelector('#map-water'), electricity = container.querySelector('#map-electricity');
  const legend = container.querySelector('#height-key');
  container.querySelector('#height-range').textContent = metadata.heightRangeLabel;
  const update = () => {
    legend.hidden = background.value !== 'height';
    apply({background: background.value, water: water.checked, electricity: electricity.checked});
  };
  for (const input of [background, water, electricity]) input.addEventListener('change', update);
  container.querySelector('#map-focus').addEventListener('click', focus);
  update();
  return next => {
    background.value = next.background; water.checked = next.water; electricity.checked = next.electricity;
    legend.hidden = next.background !== 'height';
  };
}

async function setupMapLayers({THREE, scene, requestDraw, container, camera, controls, data, terrain, groundExclusions = [], designParcel, onChange = () => {}}) {
  const tiles = createMapTiles(THREE,terrain,groundExclusions,designParcel,data,requestDraw);
  const heightBounds = terrain?.bounds ?? data.heightBounds ?? data.orthoBounds;
  const specs = {
    plain: [data.orthoBounds, -.018], ortho: [data.orthoBounds, -.015],
    height: [heightBounds, .025], water: [data.utilityBounds, .14], electricity: [data.utilityBounds, .145],
  };
  const layers = {}, meshes = {};
  for (const [name,[bounds,z]] of Object.entries(specs)) {
    const transparent = name === 'water' || name === 'electricity';
    const unlit = transparent || name === 'height';
    const Material = unlit ? THREE.MeshBasicMaterial : THREE.MeshStandardMaterial;
    const material = new Material({color:name==='plain'?'#bec7a5':0xffffff, transparent, depthWrite:!transparent,
      depthTest:!transparent,side:THREE.DoubleSide,...(unlit?{toneMapped:false}:{roughness:1})});
    const layer = tiles.add(name==='plain'?'plain-surrounding-ground':'map-overlay',bounds,z,material,transparent);
    layer.name=name; layers[name]=layer; meshes[name]=layer.root;
    scene.add(layer.root);
  }
  const boundary = utilityCircle(THREE,scene,data.utilityCenter,data.utilityRadiusM,terrain);
  meshes.boundary=boundary;
  const pending = new Map();
  function loadLayer(name) {
    if (pending.has(name)) return pending.get(name);
    const layer = layers[name];
    const loading = name==='height' && terrain
      ? Promise.resolve(terrain.heightTexture()) : mapTexture(THREE,data.assets[name]);
    const task = loading.then(texture=>{
      layer.material.map=texture; layer.material.needsUpdate=true;
      updateVisibility(); requestDraw();
    });
    pending.set(name,task);
    return task;
  }
  let state={background:'ortho',water:false,electricity:false}, syncControls;
  function updateVisibility() {
    meshes.plain.visible=state.background==='none' || !layers[state.background]?.material.map;
    meshes.ortho.visible=state.background==='ortho' && !!layers.ortho.material.map;
    meshes.height.visible=state.background==='height' && !!layers.height.material.map;
    meshes.water.visible=state.water && !!layers.water.material.map;
    meshes.electricity.visible=state.electricity && !!layers.electricity.material.map;
    boundary.visible=state.water || state.electricity;
  }
  function apply(next) {
    state={...state,...next};
    for (const name of ['ortho','height','water','electricity']) {
      if (state.background!==name && !state[name]) continue;
      loadLayer(name).catch(error=>{pending.delete(name);console.warn('Warstwa '+name,error);});
    }
    updateVisibility();
    for (const id of ['41','192']) for (const type of ['grass','soil'])
      scene.getObjectByName('context-'+type+'-'+id).visible=state.background==='none';
    syncControls?.(state); onChange(state); requestDraw();
  }
  function focus() {
    const [x,y] = data.utilityCenter;
    controls.target.set(x,y,0); camera.position.set(x,y-.001,350);
    camera.zoom = Math.min((camera.right-camera.left)/(data.utilityRadiusM*2+25),(camera.top-camera.bottom)/(data.utilityRadiusM*2+25));
    camera.updateProjectionMatrix(); controls.update(); requestDraw();
  }
  const metadata = terrain ? {...data,heightRangeLabel: terrain.range.map(v=>v.toFixed(2)).join('–')+' m n.p.m. · PL-EVRF2007-NH'} : data;
  syncControls = mapControls(container, apply, focus, metadata);
  await loadLayer('ortho');
  return {getState: () => ({...state}), setState: apply, ...tiles, focus, meshes};
}
