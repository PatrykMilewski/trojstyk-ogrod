import { binShelterPoint } from './bin-shelter.js';

const width = 1.20, depth = .64, front = -depth/2, standingEdge = front-.90;
const centerUV = [-2.52,.405];

function sitePoint(x,y) {
  return binShelterPoint(centerUV[0]-x,centerUV[1]-y);
}

function rectangle(w, ymin, ymax) {
  return [[-w/2,ymin],[w/2,ymin],[w/2,ymax],[-w/2,ymax]].map(([x,y]) => sitePoint(x,y));
}

const center = sitePoint(0,0), axis = sitePoint(1,0);
const angle = Math.atan2(axis[1]-center[1], axis[0]-center[0]);
// This span of the existing street fence has 65 mm boards and no intermediate post.
const boardHalfThickness = .0325;
export const compost193 = {
  center,angleDeg:angle*180/Math.PI,width,depth,height:.991,
  footprint:rectangle(width,front,-front),
  backingFootprint:rectangle(width,centerUV[1]-boardHalfThickness,centerUV[1]+boardHalfThickness),
  viewEye:sitePoint(0,-1.55),approachRing:rectangle(width,standingEdge,front),
  serviceArea:{id:'compost-service',parcel:'193',ring:rectangle(width,standingEdge,-front)}
};

function addCompostChambers(boxes,timber,steel,soil) {
  const posts = [], slats = [];
  for (const x of [-.566,0,.566]) {
    for (const y of [-.27,.27]) posts.push([x,y,.46,.048,.048,.92]);
    for (let i=0;i<11;i++) slats.push([x,0,.064+i*.081,.027,.51,.063]);
  }
  for (const x of [-.283,.283]) {
    for (let i=0;i<11;i++) {
      slats.push([x,.28,.064+i*.081,.522,.028,.063]);
      if (i>=4) slats.push([x,-.28,.064+i*.081,.522,.028,.063]);
    }
  }
  boxes('compost-ventilated-timber-slats',slats,timber);
  boxes('compost-frame',posts,steel);
  boxes('compost-in-chambers',[[-.283,.014,.267,.50,.484,.526],[.283,.014,.17,.50,.484,.332]],soil);
}

function addCompostPanels(THREE,group,boxes,timber,steel,zinc) {
  const pickables = [], actions = new Map(), state = {lids:[false,false],hatches:[false,false]};
  function pivot(name,position,kind,index) {
    const part = new THREE.Group();
    part.name = name;
    part.position.set(...position);
    group.add(part);
    function faces(label,parts,finish) {
      const face = boxes(label,parts,finish,part);
      pickables.push(face);
      face.userData.compostAction = kind+'-'+(index+1);
      actions.set(face,() => {
        state[kind][index] = !state[kind][index];
        const open = state[kind][index];
        if (kind==='lids') part.rotation.x = open ? -1.30 : 0;
        else part.rotation.z = open ? (index===0 ? -1 : 1)*1.58 : 0;
      });
    }
    return faces;
  }
  for (const [i,x] of [-.302,.302].entries()) {
    const lid = pivot('compost-lid-'+(i+1),[x,.307,.935],'lids',i);
    lid('compost-lid-panel',[[0,-.307,0,.596,.638,.038]],steel);
    lid('compost-lid-grip',[[0,-.528,.047,.19,.028,.022],
      [-.080,-.528,.028,.025,.028,.043],[.080,-.528,.028,.025,.028,.043]],zinc);
    boxes('compost-lid-hinges',[-.16,.16].map(offset => [x+offset,.307,.947,.09,.032,.024]),zinc);

    const side = i===0 ? 1 : -1;
    const hatch = pivot('compost-extraction-door-'+(i+1),[-side*.552,-.304,0],'hatches',i);
    hatch('compost-hatch-slats',Array.from({length:4},(_,j) =>
      [side*.264,0,.062+j*.081,.526,.032,.07]),timber);
    hatch('compost-hatch-straps',[.08,.45].map(offset => [side*offset,-.021,.18,.026,.015,.296]),steel);
    hatch('compost-hatch-pull',[[side*.423,-.052,.219,.119,.021,.025],
      ...[.376,.471].map(offset => [side*offset,-.037,.219,.024,.039,.025])],zinc);
    boxes('compost-hatch-hinges',[.095,.265].map(z => [-side*.552,-.304,z,.029,.034,.082]),zinc);
  }
  group.userData.state = state;
  group.pickables = pickables;
  group.interact = object => {
    const act = actions.get(object);
    if (!act) return false;
    act();
    group.updateMatrixWorld(true);
    return true;
  };
}

export function createCompost193(THREE) {
  const group = new THREE.Group();
  group.name = 'compost-193';
  group.position.set(...center,.045);
  group.rotation.z = angle;
  group.userData = {parcel:'193',chambers:2,kind:'compost'};
  const cube = new THREE.BoxGeometry(1,1,1);
  const material = (color,roughness) => new THREE.MeshStandardMaterial({color,roughness});
  const timber = material('#a48158',.92), steel = material('#36453c',.70), zinc = material('#a7ada6',.46);
  function boxes(name,parts,finish,parent=group) {
    const batch = new THREE.InstancedMesh(cube,finish,parts.length), matrix = new THREE.Matrix4();
    parts.forEach(([x,y,z,w,d,h],i) => batch.setMatrixAt(i,matrix.makeScale(w,d,h).setPosition(x,y,z)));
    batch.name = name;
    batch.castShadow = batch.receiveShadow = true;
    parent.add(batch);
    return batch;
  }
  addCompostChambers(boxes,timber,steel,material('#493a28',1));
  addCompostPanels(THREE,group,boxes,timber,steel,zinc);
  return group;
}
