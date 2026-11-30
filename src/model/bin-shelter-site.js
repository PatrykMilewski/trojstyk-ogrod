import { binCollectionLayout, binShelterPoint } from './bin-shelter.js';
import { compost193 } from './compost.js';

const binHalfWidth = binCollectionLayout.width/2;
const binGardenStrip = .95;

function siteRectangle(half,from,to) {
  return [[-half,from],[half,from],[half,to],[-half,to]].map(([u,v])=>binShelterPoint(u,v));
}

export function binShelterSite(streetWalk) {
  const {frontInset,sillDepth,rear,baseZ,roadZ} = binCollectionLayout;
  const [hinge] = streetWalk.ring, inner = streetWalk.ring.at(-2), along = streetWalk.ring.at(-3);
  const walkDepth = Math.hypot(inner[0]-hinge[0],inner[1]-hinge[1]);
  const walkLength = Math.hypot(along[0]-inner[0],along[1]-inner[1]);
  function atWalkCorner(across,beyond) {
    return inner.map((p,i)=>p+across*(along[i]-p)/walkLength+beyond*(p-hinge[i])/walkDepth);
  }
  const join = [inner,atWalkCorner(binGardenStrip,0)];
  const [, ,compostWicketCorner,compostBinCorner] = compost193.approachRing;
  const gardenPath = [...join,atWalkCorner(binGardenStrip/Math.sqrt(2),binGardenStrip/Math.sqrt(2)),
    atWalkCorner(0,binGardenStrip),binShelterPoint(-binHalfWidth,rear+binGardenStrip),
    binShelterPoint(binHalfWidth,rear+binGardenStrip),binShelterPoint(binHalfWidth,rear),
    binShelterPoint(-binHalfWidth,rear),
    compostBinCorner,compostWicketCorner];
  const footprint = siteRectangle(binHalfWidth,frontInset,rear);
  const apron = siteRectangle(binHalfWidth,frontInset,sillDepth);
  const floors = [{id:'bin-shelter-garden-path',parcel:'193',ring:gardenPath,z:.045},
    {id:'street-walk-193',parcel:'193',ring:streetWalk.ring,z:.045},
    {id:'bin-shelter-floor',parcel:'193',ring:siteRectangle(binHalfWidth,sillDepth,rear),z:baseZ}];
  const ramps = [{id:'bin-shelter-collection-apron',start:binShelterPoint(0,frontInset),end:binShelterPoint(0,sillDepth),
    width:2*binHalfWidth,z0:roadZ,z1:baseZ,ring:apron}];
  const exclusions = [floors[0],floors[2],{parcel:'193',...ramps[0]},compost193.serviceArea];
  // Keep the turf hole just inside the surveyed boundary for triangulation.
  const grassHole = siteRectangle(binHalfWidth,frontInset+.00001,rear);
  return {join,gardenPath,apron,footprint,grassHole,exclusions,floors,ramps};
}

export function createBinShelterAccess(THREE,site) {
  const group = new THREE.Group();
  group.name = 'bin-shelter-access-193';
  const material = new THREE.MeshStandardMaterial({color:'#bcbdb1', roughness:.91, side:THREE.DoubleSide});
  function surface(id,ring,heightAt) {
    const shape = new THREE.Shape(ring.map(p => new THREE.Vector2(...p)));
    const geometry = new THREE.ShapeGeometry(shape);
    const positions = geometry.getAttribute('position');
    for (let i=0; i<positions.count; i++) {
      positions.setZ(i,heightAt(positions.getX(i),positions.getY(i)));
    }
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = 'surface-'+id;
    mesh.userData.parcel = '193';
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  for (const floor of site.floors) {
    if (floor.id !== 'street-walk-193') surface(floor.id,floor.ring,() => floor.z);
  }
  for (const {id,start,end,z0,z1,ring} of site.ramps) {
    const dx=end[0]-start[0], dy=end[1]-start[1];
    surface(id,ring,(x,y) => z0 + (z1-z0)*((x-start[0])*dx+(y-start[1])*dy)/(dx*dx+dy*dy));
  }
  return group;
}

export function clipBinShelterFence(batches) {
  const [x,y] = binShelterPoint(0,0), [sx,sy] = binShelterPoint(1,0);
  const ux = sx-x, uy = sy-y;
  const to = binCollectionLayout.overallWidth/2, from = -to;
  const postWidth = .11, angle = Math.atan2(uy,ux);
  const ends = new Map();

  // Split the original boards and shadow casters individually, retaining the post spacing.
  for (const kind of ['boards','posts','shadows']) {
    batches[kind] = batches[kind].flatMap(item => {
      const [cx,cy,z,width,depth,height,itemAngle] = item;
      if (Math.abs((cx-x)*uy-(cy-y)*ux)>.001 ||
        Math.abs(Math.cos(itemAngle)*uy-Math.sin(itemAngle)*ux)>.001) return [item];
      const u = (cx-x)*ux+(cy-y)*uy;
      const start = u-width/2, end = u+width/2;
      if (kind==='posts') return end>from-postWidth && start<to+postWidth ? [] : [item];
      if (end<=from || start>=to) return [item];
      if (kind==='shadows') {
        for (const edge of [from,to]) if (start<edge && edge<end) ends.set(edge,height);
      }
      return [[start, Math.min(end,from)], [Math.max(start,to), end]]
        .filter(([a,b]) => b-a>.0001)
        .map(([a,b]) => [x+(a+b)/2*ux, y+(a+b)/2*uy, z, b-a, depth, height, itemAngle]);
    });
  }
  for (const [edge,height] of ends) {
    const center = binShelterPoint(edge+Math.sign(edge)*postWidth/2,0);
    batches.posts.push([...center,0,postWidth,postWidth,height,angle]);
  }
}
