import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const html = await readFile(new URL('../trzy-domy-3d/index.html', import.meta.url), 'utf8');
const imports = JSON.parse(html.split('<script type="importmap">')[1].split('</script>')[0]).imports;
const core = Buffer.from(imports.three.split(',')[1], 'base64').toString('utf8').replaceAll("'three/core'", `'${imports['three/core']}'`);
const THREE = await import(`data:text/javascript;base64,${Buffer.from(core).toString('base64')}`);

const f4Source = await readFile(new URL('../src/model/felicje4.js', import.meta.url), 'utf8');
assert(html.includes(f4Source.replaceAll('export ', '')), 'felicje4.js source must match the published runtime in trzy-domy-3d/index.html');
const { FELICJE4_SPEC, createFelicje4RoofMath, addFelicje4Model } = await import(`data:text/javascript;base64,${Buffer.from(f4Source).toString('base64')}`);
const walkSource = await readFile(new URL('../src/model/walk.js', import.meta.url), 'utf8');
const { createWalkCollision, createWalkMotion } = await import(`data:text/javascript;base64,${Buffer.from(walkSource).toString('base64')}`);

const marker = 'const [source,garden,house,neighbors]=';
const start = html.indexOf(marker) + marker.length;
const [, , , neighbors] = JSON.parse(html.slice(start, html.indexOf(';\nconst landscaping=', start)));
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
