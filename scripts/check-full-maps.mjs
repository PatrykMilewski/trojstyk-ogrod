import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';
import {mapGroundGeometry} from '../src/model/ground-surfaces.js';

const root=new URL('../',import.meta.url);
const THREE=await import(new URL('trzy-domy-3d/full-assets/three-core.js',root));
const source=readFileSync(new URL('src/model/map-tiles.js',root),'utf8');

test('tiles preserve ground area, catalogue UVs and house openings',()=>{
  const split=runInNewContext(source+'\nsplitMapTiles');
  const bounds=[0,0,100,100],hole=[[38,38],[38,64],[64,64],[64,38]];
  const geometry=mapGroundGeometry(THREE,bounds,[hole]);
  const tiles=split(THREE,geometry,bounds,3,3,.4,.4);
  let area=0;
  for (const {flat,bounds:[l,b,r,t]} of tiles) {
    const pos=flat.attributes.position,uv=flat.attributes.uv;
    for(let i=0;i<pos.count;i++) {
      const x=pos.getX(i),y=pos.getY(i);
      assert(x>=l-.001 && x<=r+.001 && y>=b-.001 && y<=t+.001);
      assert(Math.abs(uv.getX(i)-x/100)<1e-6 && Math.abs(uv.getY(i)-y/100)<1e-6);
    }
    for(let i=0;i<flat.index.count;i+=3) {
      const [a,b,c]=[0,1,2].map(n=>new THREE.Vector3().fromBufferAttribute(pos,flat.index.getX(i+n)));
      area+=new THREE.Triangle(a,b,c).getArea();
    }
    const ray=new THREE.Raycaster(new THREE.Vector3(50,50,5),new THREE.Vector3(0,0,-1));
    assert.equal(ray.intersectObject(new THREE.Mesh(flat,new THREE.MeshBasicMaterial({side:THREE.DoubleSide}))).length,0);
  }
  assert(Math.abs(area-(10000-26*26))<.01);
});

test('terrain is built on camera entry, shared across map layers and reused on return',()=>{
  let drapes=0;
  const terrain={range:[0,1],datum:0,drape:flat=>{drapes++;return flat.clone();}};
  const make=runInNewContext(source+'\ncreateMapTiles',{mapGroundGeometry});
  const bounds=[0,0,512,512], tiles=make(THREE,terrain,[],null,{orthoBounds:bounds},()=>{});
  const first=tiles.add('map-overlay',bounds,0,new THREE.MeshBasicMaterial());
  const second=tiles.add('plain',bounds,-.01,new THREE.MeshBasicMaterial());
  const camera=new THREE.OrthographicCamera(-10,10,10,-10,.1,100);
  function visit(x,y) {camera.position.set(x,y,20);camera.lookAt(x,y,0);tiles.updateCamera(camera,600);}
  assert.equal(drapes,0);
  visit(30,30);
  const local=drapes;
  assert(local>0 && local<first.entries.length/2);
  assert.equal(first.entries.length,second.entries.length);
  visit(475,475);
  const explored=drapes;
  assert(explored>local);
  visit(30,30);
  assert.equal(drapes,explored);
});
