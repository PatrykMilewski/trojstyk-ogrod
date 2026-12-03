import test from 'node:test';
import assert from 'node:assert/strict';
import { html, load, neighbors, read, THREE } from './model-191-fixture.mjs';

const f4Source = await read('../src/model/felicje4.js');
assert.equal(await read('../src/model/felicje-191.js'), await read('../trzy-domy-3d/felicje-191.js'));
assert.equal(await read('../src/model/felicje-adaptacja-191.js'), await read('../trzy-domy-3d/felicje-adaptacja-191.js'));
assert(html.includes("from './felicje-191.js'"), 'standalone.html must import dedicated felicje-191.js');
assert(html.includes("from './felicje-adaptacja-191.js'"), 'standalone.html must import dedicated felicje-adaptacja-191.js');
const { FELICJE4_SPEC, createFelicje4RoofMath, addFelicje4Model } = await load(f4Source);
const { createWalkCollision, createWalkMotion } = await load(await read('../src/model/walk.js'));
const model191 = neighbors.houses.find((h) => h.parcel === '191');

test('Dom w Felicjach 4 (G2) — wymiary katalogowe i geometria dachu 40°', () => {
  assert.equal(FELICJE4_SPEC.code, 'me122419a0b30c');
  assert.equal(FELICJE4_SPEC.widthM, 15.40);
  assert.equal(FELICJE4_SPEC.depthM, 17.50);
  assert.equal(FELICJE4_SPEC.rooms.length, 20);

  const roof = createFelicje4RoofMath(0.15);
  assert.ok(roof.zMainRidgeOut > roof.zGarageRidgeOut);
  assert.ok(roof.zGarageRidgeOut > roof.zSalonRidgeOut);
  assert.ok(Math.abs((roof.zMainRidgeOut - 0.15) - 7.98) < 0.25);
  assert.ok(Math.abs(roof.innerRoofZ(2.0, 3.66) - (roof.zA + 1.10)) < 1e-6);
  // Pustka nad salonem nie jest przecięta połacią główną
  assert.ok(roof.innerRoofZ(7.66, 2.0) > roof.mainIn(2.0) + 1.5);
  // Strych ocieplony nad garażem ma pełną wysokość pod dachem garażowym
  assert.ok(roof.innerRoofZ(11.71, 15.0) > roof.mainIn(15.0) + 2.0);
});

test('Dom w Felicjach 4 (G2) — kompletny model 3D, orientacja i spójność ścian (real THREE)', () => {
  const scene = new THREE.Group();
  const res = addFelicje4Model({ THREE, scene, house: model191 });

  // Orientacja: garaż (x=15.40) po stronie u=0.50 (z prawej patrząc od drogi)
  const [uGar, vGar] = res.frame.toUV(15.40, 17.50);
  const [uKuch, vSal] = res.frame.toUV(0.0, 0.0);
  assert.ok(Math.abs(uGar - 0.50) < 1e-6);
  assert.ok(Math.abs(vGar - 19.44) < 1e-6);
  assert.ok(Math.abs(uKuch - 15.90) < 1e-6);
  assert.ok(Math.abs(vSal - 1.94) < 1e-6);

  const shellKinds = new Set(res.shellGroup.children.map((m) => m.userData.kind));
  for (const kind of ['plinth', 'wall', 'window', 'window-frame', 'garage-door', 'roof', 'pergola', 'porch', 'chimney']) {
    assert.ok(shellKinds.has(kind), `Brak elementów typu ${kind} w bryle zewnętrznej`);
  }

  assert.equal(res.roofWindowsGroup.children.filter((m) => m.userData.kind === 'roof-window').length, 5);

  const intKinds = new Set(res.interiorGroup.children.map((m) => m.userData.kind));
  for (const kind of ['floor', 'partition', 'slab', 'stairs', 'railing', 'roof-lining', 'furniture']) {
    assert.ok(intKinds.has(kind), `Brak elementów typu ${kind} we wnętrzu`);
  }

  // Nawigacja spaceru: wejście, podłogi obu kondygnacji, rampa schodów, przeszkody
  assert.equal(res.navigation.entry.length, 3);
  assert.ok(res.navigation.floors.some((f) => f.id === '191-attic-strych'));
  assert.ok(res.navigation.floors.some((f) => f.id === '191-attic-antresola'));
  assert.equal(res.navigation.ramps.length, 1);
  assert.ok(res.navigation.obstacles.length > 40);

  // Brak NaN w wierzchołkach geometrii
  for (const grp of [res.shellGroup, res.interiorGroup, res.roofWindowsGroup]) {
    for (const child of grp.children) {
      const pos = child.geometry?.attributes?.position;
      if (!pos) continue;
      for (let i = 0; i < pos.array.length; i++) {
        assert.ok(Number.isFinite(pos.array[i]), `NaN/Inf w geometrii ${child.name}`);
      }
    }
  }
});

test('Dom w Felicjach 4 (G2) — spacer 3D: przejście z wiatrołapu przez parter, schody i poddasze na strych', () => {
  const scene = new THREE.Group();
  const res = addFelicje4Model({ THREE, scene, house: model191 });
  const collision = createWalkCollision([]);
  const motion = createWalkMotion(collision, res.navigation);
  const walkTo = (cx, cy, maxSteps = 220) => {
    const [tx, ty] = res.frame.toWorld(cx, cy);
    for (let i = 0; i < maxSteps; i++) {
      const cur = motion.getState().position;
      const dx = tx - cur[0];
      const dy = ty - cur[1];
      const dist = Math.hypot(dx, dy);
      if (dist < 0.22) return true;
      motion.move(1, 0, Math.min(0.05, dist / 2.2), Math.atan2(dx, dy));
    }
    return false;
  };

  motion.reset(res.navigation.entry);
  for (const [label, x, y] of [
    ['Wykusz salonu', 5.80, 2.60],
    ['Powrót przez salon', 5.40, 5.20],
    ['Kuchnia', 3.80, 7.00],
    ['Hol środek', 5.40, 8.20],
    ['Wiatrołap drzwi', 7.54, 9.00],
    ['Wiatrołap drzwi do garażu', 7.90, 11.15],
    ['Wejście do garażu (wolne przejście!)', 9.30, 11.40],
    ['Powrót do wiatrołapu', 7.54, 11.15],
    ['Powrót do holu', 7.54, 8.20],
    ['Hol pod schodami', 5.60, 7.10],
    ['Wejście na schody', 6.10, 7.10],
    ['Wejście po schodach na poddasze', 10.25, 7.10],
    ['Korytarz boczny', 10.25, 10.50],
    ['Drzwi na strych ocieplony', 10.35, 12.00],
    ['Strych ocieplony', 11.50, 14.00],
  ]) {
    assert.ok(walkTo(x, y), `Nie udało się dojść do: ${label} (${x}, ${y})`);
  }
  const finalPos = motion.getState().position;
  assert.ok(finalPos[2] > res.roof.zA - 0.1, `Oczekiwano poziomu poddasza, otrzymano z=${finalPos[2]}`);

  // Animacja otwierania drzwi przy zbliżeniu (jak na /193)
  assert.equal(res.walkDoors.length, 16);
  const wiatrolapDoor = res.walkDoors.find((d) => d.userData.id === 'wiatrolap-hol');
  assert.ok(wiatrolapDoor);
  const [dx, dy] = res.frame.toWorld(7.54, 9.01);
  res.updateHallDoors(new THREE.Vector3(dx, dy, res.roof.zG + 1.6));
  assert.ok(wiatrolapDoor.userData.open > 0.9, `Drzwi powinny się otworzyć przy zbliżeniu (open=${wiatrolapDoor.userData.open})`);
  res.updateHallDoors(null);
  assert.equal(wiatrolapDoor.userData.open, 0, 'Drzwi powinny się zamknąć po oddaleniu');

  // Animacja otwierania bramy garażowej przy zbliżeniu
  const gPanel0 = res.shellGroup.children.find((m) => m.name === 'garage-door-panel-0');
  assert.ok(gPanel0);
  const [gx, gy] = res.frame.toWorld(11.71, 16.50);
  res.updateHallDoors(new THREE.Vector3(gx, gy, res.roof.zG + 1.6));
  assert.ok(gPanel0.position.z > 1.8, `Brama garażowa powinna się unieść przy zbliżeniu (z=${gPanel0.position.z})`);
  res.updateHallDoors(null);
  assert.equal(gPanel0.position.z, 0, 'Brama garażowa powinna się zamknąć po oddaleniu');
});

test('Dom w Felicjach 4 — wariant adaptacji stodołowej (dach bezokapowy na rąbek, rama szczytowa, 1 komin)', () => {
  const scene = new THREE.Group();
  const adapt = addFelicje4Model({ THREE, scene, house: model191, variant: 'stodola-adapt' });
  assert.equal(adapt.shellGroup.name, 'house-191-adapt');
  assert.equal(adapt.walkDoors.length, 16);
  const names = new Set(adapt.shellGroup.children.map((m) => m.name));
  assert.ok(names.has('portal-salon-west'), 'Brak głębokiej ramy szczytowej wykusza');
  assert.ok(names.has('portal-salon-east'), 'Brak głębokiej ramy szczytowej wykusza');
  assert.ok(names.has('felicje-191-terrace-canopy-fascia'), 'Brak czarnego zadaszenia tarasowego');
  assert.ok(adapt.shellGroup.children.some((m) => m.name.startsWith('seam-')), 'Brak rąbków stojących blachy');
  assert.equal(adapt.shellGroup.children.filter((m) => m.name.startsWith('felicje-191-chimney-fireplace')).length, 1);
  assert.equal(adapt.shellGroup.children.filter((m) => /chimney-(vent|boiler)/.test(m.name)).length, 0);
});

for (const variant of ['catalogue', 'stodola-adapt']) {
  test(`Felicje (${variant}) — clear skylight openings and supported photovoltaic modules`, () => {
    const scene = new THREE.Group();
    const model = addFelicje4Model({ THREE, scene, house: model191, variant });
    scene.updateMatrixWorld(true);
    const shell = model.shellGroup.children;
    const roofFaces = shell.filter(m => m.name.startsWith('roof-'));
    const lining = model.interiorGroup.children.filter(m => m.userData.kind === 'roof-lining');
    const seams = shell.filter(m => m.name.startsWith('seam-'));
    const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, 0, -1));
    const rayAt = (x, y, meshes) => {
      const [wx, wy] = model.frame.toWorld(x, y);
      ray.ray.origin.set(wx, wy, model.roof.zMainRidgeOut + 1);
      return ray.intersectObjects(meshes, false);
    };
    const catBounds = mesh => {
      const p = mesh.geometry.attributes.position;
      const corners = Array.from({ length: p.count }, (_, i) => model.frame.worldToCat([p.getX(i), p.getY(i)]));
      const xs = corners.map(c => c[0]), ys = corners.map(c => c[1]);
      return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
    };
    const windows = model.roofWindowsGroup.children.filter(m => m.userData.kind === 'roof-window');
    assert.equal(windows.length, 5);
    for (const window of windows) {
      const { x0, x1, y0, y1 } = catBounds(window);
      for (const xf of [0.12, 0.5, 0.88]) {
        for (const yf of [0.12, 0.5, 0.88]) {
          const x = x0 + (x1 - x0) * xf, y = y0 + (y1 - y0) * yf;
          assert.ok(rayAt(x, y, [window]).length, window.name);
          assert.equal(rayAt(x, y, [...roofFaces, ...lining]).length, 0, window.name);
        }
      }
      for (const x of [x0 - 0.10, x1 + 0.10]) {
        assert.ok(rayAt(x, (y0 + y1) / 2, roofFaces).length, window.name);
        assert.ok(rayAt(x, (y0 + y1) / 2, lining).length, window.name);
      }
      for (const seam of seams) {
        const rib = catBounds(seam);
        assert.ok(rib.x1 <= x0 + 1e-4 || rib.x0 >= x1 - 1e-4 ||
          rib.y1 <= y0 + 1e-4 || rib.y0 >= y1 - 1e-4, `${seam.name} crosses ${window.name}`);
      }
    }

    for (const [id, face, count] of [
      ['sw-', 'roof-main-north', 10], ['se-gar-', 'roof-garage-west', 4], ['se-sal-', 'roof-salon-west', 3],
    ]) {
      const panels = shell.filter(m => m.name.startsWith('felicje4-pv-' + id) && m.name.endsWith('-frame'));
      assert.equal(panels.length, count);
      for (const panel of panels) {
        const { x0, x1, y0, y1 } = catBounds(panel);
        const xs = [x0, x1, model.roof.salonRidgeX, model.roof.garageRidgeX].filter(x => x >= x0 && x <= x1);
        for (const x of xs) {
          for (const y of [y0, y1]) {
            assert.equal(rayAt(x, y, roofFaces)[0]?.object.name, face, panel.name);
          }
        }
      }
    }
  });
}

test('Otwory elewacji pozostają widoczne, a ściana nad drzwiami zatrzymuje spacer', () => {
  for (const variant of ['catalogue', 'stodola-adapt']) {
    const scene = new THREE.Group();
    const model = addFelicje4Model({ THREE, scene, house: model191, variant });
    const eyeZ = model.roof.zG + 1.6;
    const fromCat = (x, y) => new THREE.Vector3(...model.frame.toWorld(x, y), eyeZ);
    const rayTo = (eye, target) => new THREE.Raycaster(eye, target.clone().sub(eye).normalize(), 0, eye.distanceTo(target));
    model.updateHallDoors(fromCat(15.6, 7.775));
    scene.updateMatrixWorld(true);
    const shell = model.shellGroup.children;
    assert.equal(rayTo(fromCat(16, 7.775), fromCat(14.8, 7.775)).intersectObjects(shell).length, 0, variant);
    const sidelight = rayTo(fromCat(6.77, 12.5), fromCat(6.77, 11.8)).intersectObjects(shell);
    assert.ok(sidelight.length && sidelight.every(hit => hit.object.name === 'felicje-191-entry-sidelight-glass'), variant);

    const atHeight = z => createWalkCollision(model.navigation.obstacles.filter(w => w.minZ < z && w.maxZ > z));
    const entry = model.frame.toWorld(7.47, 12.03);
    assert.equal(atHeight(eyeZ).blocked(entry), false);
    assert.equal(atHeight(model.roof.zG + 2.4).blocked(entry), true);
  }
});
