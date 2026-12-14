// Plan coordinates at the glazing plane, with the outward direction in local Y.
const facadeShades193 = [
  ['O1', 'Wiatrołap', 8.50, 4.46, 0, -1, [2]],
  ['O2', 'Pokój zabaw', 11.71, 4.46, 0, -1, [1.50]],
  ['O3a', 'Pokój zabaw · bok', 14.39, 8.46, 1, -1, [.76]],
  ['O3b', 'Gabinet', 14.39, 9.42, 1, -1, [2.14]],
  ['O4', 'Jadalnia · taras', 8.25, 13.93, 1, -1, [1.35, 1.35]],
  ['O5', 'Salon · ogród', 1, 16.86, 0, 1, [2.17, 2.16, 2.17]],
  ['O6', 'Kuchnia', .25, 9.21, 1, 1, [1.10, 1.90]]
];

function facadeBay193(THREE, parent, metal, unit, width, offset, outward) {
  const height = 2.35, head = height - .10, count = Math.ceil(head / .070);
  const bars = new THREE.InstancedMesh(unit, metal, count + 4);
  bars.name = parent.name + '-lamellae-' + parent.children.length;
  bars.castShadow = bars.receiveShadow = true;
  bars.position.x = offset;
  parent.add(bars);
  const pose = new THREE.Object3D();
  function bar(index, x, y, z, w, d, h, angle = 0) {
    pose.position.set(x, outward*y, z);
    pose.scale.set(w, d, h);
    pose.rotation.x = outward*angle;
    pose.updateMatrix();
    bars.setMatrixAt(index, pose.matrix);
  }
  // The backs of the guides sit in the window profiles. The cassette meets the lintel.
  for (const [i,x] of [.012,width-.012].entries()) bar(i,x,.050,head/2,.024,.094,head);
  bar(2,width/2,.063,height-.05,width,.126,.10);
  return (extent, tilt) => {
    const travel = (head-.016)*extent/100;
    const angle = THREE.MathUtils.degToRad(tilt);
    const span = .083*Math.abs(Math.sin(angle)) + .005*Math.cos(angle);
    const deployed = travel < span ? 0 : Math.ceil(count * extent/100);
    const inset = Math.max(span/2, travel/(2*Math.max(1,deployed)));
    bars.count = 4 + deployed;
    bar(3,width/2,.074,head-travel-.008,width-.036,.040,.016);
    for (let i=0; i<deployed; i++) {
      const z = head - inset - i*(travel-2*inset)/Math.max(1,deployed-1);
      bar(i+4,width/2,.074,z,width-.040,.083,.005,angle);
    }
    bars.instanceMatrix.needsUpdate = true;
    bars.computeBoundingSphere();
    bars.computeBoundingBox();
  };
}

function facadeDrive193(THREE, state, bays) {
  let current = 0, motion;
  function draw(extent) {
    current = extent;
    for (const apply of bays) apply(current, state.tilt);
  }
  function set(extent, tilt, animate = false) {
    state.tilt = THREE.MathUtils.clamp(tilt,-82,82);
    if (extent === undefined) return draw(current);
    state.extent = THREE.MathUtils.clamp(extent,0,100);
    motion = animate && current !== state.extent ? {from:current,start:performance.now()} : null;
    draw(motion ? current : state.extent);
  }
  function update(now) {
    if (!motion) return false;
    const distance = state.extent-motion.from;
    const travel = Math.max(0,now-motion.start)/10;
    if (travel >= Math.abs(distance)) {
      draw(state.extent);
      motion = null;
    } else draw(motion.from+Math.sign(distance)*travel);
    return true;
  }
  set(0,0);
  return {state,set,update};
}

export function createFacadeBlinds193(THREE, parent) {
  const metal = new THREE.MeshStandardMaterial({color:'#394149', roughness:.49, metalness:.38});
  const unit = new THREE.BoxGeometry(1,1,1);
  const controls = new Map();
  for (const [id,label,x,y,side,outward,widths] of facadeShades193) {
    const group = new THREE.Group();
    group.name = 'facade-blind-' + id;
    group.position.set(x,y,0);
    group.rotation.z = side*Math.PI/2;
    parent.add(group);
    let offset = 0;
    const bays = widths.map(width => {
      const apply = facadeBay193(THREE,group,metal,unit,width,offset,outward);
      offset += width;
      return apply;
    });
    controls.set(id, {label,...facadeDrive193(THREE,group.userData,bays)});
  }
  return controls;
}

// The operable office sash keeps its own action. The adjacent fixed light controls O3b.
const facadePanes193 = {
  O1:['facade-front-wing-glass-1'], O2:['facade-front-wing-glass-2'],
  O3a:['facade-wing-end-glass-0'], O3b:['facade-wing-end-glass-1'],
  O4:['facade-terrace-glass-0','terrace-slider-glass'],
  O5:['facade-garden-glass-0-pane-0','living-slider-glass','facade-garden-glass-0-pane-2'],
  O6:['facade-main-side-glass-0']
};

export function facadeBlindTap193(parent, controls, makePicker, changed) {
  const targets = new Map();
  for (const [id,names] of Object.entries(facadePanes193)) {
    for (const name of ['facade-blind-'+id, ...names]) {
      const target = parent.getObjectByName(name);
      if (target) targets.set(target, id);
    }
  }
  const guards = ['office-window-sash','front-gable-glass-0','wing-gable-glass-0','garden-gable-glass-0'].map(name=>parent.getObjectByName(name));
  const pick = makePicker([...targets.keys(), ...guards.filter(Boolean)]);
  return (ndc, camera) => {
    const id = targets.get(pick(ndc,camera));
    if (!id) return false;
    const {state,set} = controls.get(id);
    set(state.extent===100 ? 0 : 100,0,true);
    changed();
    return true;
  };
}

export function bindFacadeBlinds193(controls, redraw, canvas) {
  const trigger = document.getElementById('facade-shades');
  const panel = document.getElementById('blind-controls');
  const select = panel.querySelector('select');
  const sliders = [...panel.querySelectorAll('input')];
  for (const [id,{label}] of controls) select.add(new Option(label+' · '+id, id));
  function refresh() {
    const chosen = select.value ? [controls.get(select.value)] : [...controls.values()];
    for (const slider of sliders) {
      const value = chosen[0].state[slider.name];
      slider.value = value;
      const mixed = chosen.some(item=>item.state[slider.name]!==value);
      slider.nextElementSibling.textContent = mixed ? 'różne' : value+(slider.name==='tilt'?'°':'%');
    }
  }
  function changed() {
    if (!panel.hidden) refresh();
    redraw();
  }
  function change({extent,tilt}, animate = false) {
    for (const [id,{state,set}] of controls) {
      if (select.value && select.value !== id) continue;
      set(extent,tilt??state.tilt,animate);
    }
    changed();
  }
  select.onchange = refresh;
  for (const slider of sliders) slider.oninput = () => change({[slider.name]:slider.valueAsNumber});
  for (const button of panel.querySelectorAll('[data-extent]'))
    button.onclick = () => change({extent:Number(button.dataset.extent),tilt:0},true);
  function toggle(open) {
    panel.hidden = !open;
    trigger.setAttribute('aria-expanded', String(open));
    if (open) refresh();
    (open ? select : canvas).focus({preventScroll:true});
  }
  trigger.onclick = () => toggle(panel.hidden);
  panel.querySelector('[aria-label="Zamknij"]').onclick = () => toggle(false);
  document.addEventListener('keydown', event => {
    if (panel.hidden || event.key!=='Escape' || event.target.closest?.('dialog[open]')) return;
    event.preventDefault();
    event.stopPropagation();
    toggle(false);
  });
  return changed;
}
