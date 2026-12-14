export function interiorGroundRings(house, neighbors) {
  const icon = house.meshes.filter(mesh => /^ground-wall-\d+$/.test(mesh.id))
    .map(mesh => mesh.vertices[0].slice(0, 2));
  const floryda = neighbors.houses.find(model => model.parcel === '190')
    ?.meshes.find(mesh => mesh.id === 'ground-storey');
  const icon191 = neighbors.houses.find(model => model.parcel === '191' && model.metadata?.model?.startsWith('Stodoła Icon'))
    ?.meshes.filter(mesh => /^ground-wall-\d+$/.test(mesh.id));
  const minimum = floryda ? Math.min(...floryda.vertices.map(point => point[2])) : 0;
  return [
    {parcel: '193', ring: icon},
    ...(floryda ? [{parcel: '190', ring: floryda.vertices
      .filter(point => Math.abs(point[2] - minimum) < 1e-6).map(point => point.slice(0, 2))}] : []),
    ...(icon191?.length ? [{parcel: '191', ring: icon191.map(mesh => mesh.vertices[0].slice(0, 2))}] : [])
  ];
}

// The lowered deck touches two façades. A single cut also clears the bay between the garden piers.
export function iconDeckCut193(footprints, terrace) {
  return footprints.map(item => item.parcel === '193'
    ? {...item, ring: [...item.ring.slice(0, 4), ...terrace.slice(1, 5), item.ring[7]]}
    : item);
}

function groundRingContains(point, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j];
    if ((a[1] > point[1]) !== (b[1] > point[1]) &&
      point[0] < (b[0] - a[0]) * (point[1] - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}

export function groundSurfaceGeometry(THREE, {ring, holes = [], exclusions = []}) {
  const shape = new THREE.Shape(ring.map(point => new THREE.Vector2(...point)));
  const interiorHoles = exclusions.filter(hole => hole.length >= 3 && hole.every(point => groundRingContains(point, ring)));
  shape.holes = [...holes, ...interiorHoles].map(hole => new THREE.Path(hole.map(point => new THREE.Vector2(...point))));
  return new THREE.ShapeGeometry(shape);
}

export function mapGroundGeometry(THREE, bounds, exclusions = [], parcelRing) {
  const [left, bottom, right, top] = bounds;
  const geometry = groundSurfaceGeometry(THREE, {ring: parcelRing ?? [[left,bottom],[right,bottom],[right,top],[left,top]], exclusions});
  const positions = geometry.getAttribute('position'), uv = geometry.getAttribute('uv');
  for (let i = 0; i < positions.count; i++) uv.setXY(i,
    (positions.getX(i) - left) / (right - left), (positions.getY(i) - bottom) / (top - bottom));
  return geometry;
}
