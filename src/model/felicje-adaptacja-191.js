// Independent 3D house model for Parcel /191: Dom w Felicjach 4 — Adaptacja stodołowa.
// Editing walls, roof, openings or interior here never affects catalogue "w Felicjach", Stodoła /191, or /193.
// Dom w Felicjach 4 (G2) — Archon me122419a0b30c
// Wierny model 3D bryły zewnętrznej, dachu 40° z krzyżującymi się połaciami,
// pełnej grubości ścian (42 cm zewn., 14–30 cm wewn.), wnętrz parteru i poddasza
// (w tym strychu ocieplonego nad garażem) oraz nawigacji spaceru 3D na działce /191.

export const FELICJE_ADAPTACJA_191_SPEC = {
  code: 'me122419a0b30c',
  name: 'Dom w felicjach 4 (G2) — adaptacja z pompą ciepła i rekuperacją',
  catalogueUrl: 'https://www.archon.pl/projekty-domow/projekt-dom-w-felicjach-4-g2-me122419a0b30c',
  widthM: 15.40,
  depthM: 17.50,
  rearDepthM: 3.24,
  mainDepthM: 9.00,
  frontDepthM: 5.26,
  garageX0: 8.02,
  salonX0: 4.50,
  salonX1: 10.82,
  extWallM: 0.42,
  groundClearM: 2.67,
  atticFloorRelM: 2.96,
  kneeWallInnerM: 1.10,
  atticClearM: 2.89,
  roofPitchDeg: 40,
  roofThicknessM: 0.50,
  eaveOverhangM: 0.62,
  gableOverhangM: 0.50,
  rooms: [
    { id: '191-wiatrolap', name: 'Wiatrołap', level: 0, area: 5.70 },
    { id: '191-hol', name: 'Hol', level: 0, area: 12.98 },
    { id: '191-spizarnia', name: 'Spiżarnia', level: 0, area: 3.98 },
    { id: '191-kuchnia', name: 'Kuchnia', level: 0, area: 18.22 },
    { id: '191-salon', name: 'Salon + Jadalnia', level: 0, area: 48.36 },
    { id: '191-gabinet', name: 'Gabinet', level: 0, area: 12.94 },
    { id: '191-lazienka', name: 'Łazienka', level: 0, area: 3.66 },
    { id: '191-kotlownia', name: 'Kotłownia', level: 0, area: 8.25 },
    { id: '191-garaz', name: 'Garaż', level: 0, area: 41.80 },
    { id: '191-schody', name: 'Schody', level: 1, area: 4.10 },
    { id: '191-korytarz', name: 'Korytarz', level: 1, area: 9.37 },
    { id: '191-lazienka-poddasze', name: 'Łazienka', level: 1, area: 7.94 },
    { id: '191-pokoj-a', name: 'Pokój', level: 1, area: 13.79 },
    { id: '191-pokoj-b', name: 'Pokój', level: 1, area: 13.48 },
    { id: '191-antresola', name: 'Antresola', level: 1, area: 14.25 },
    { id: '191-garderoba', name: 'Garderoba', level: 1, area: 3.89 },
    { id: '191-pokoj-c', name: 'Pokój', level: 1, area: 14.42 },
    { id: '191-korytarz-boczny', name: 'Korytarz', level: 1, area: 4.74 },
    { id: '191-pralnia', name: 'Pralnia', level: 1, area: 5.66 },
    { id: '191-strych', name: 'Strych ocieplony', level: 1, area: 24.03 },
  ],
};

// Funkcje dachowe (40°) dla 3 krzyżujących się dachów dwuspadowych w układzie katalogowym (x, y)
// x: 0 (kuchnia/zachód) -> 15.40 (garaż/wschód)
// y: 0 (ogród/wykusz salonu) -> 17.50 (ulica/front garażu)
export function createFelicjeAdaptacja191RoofMath(zG = 0.15) {
  const S = FELICJE_ADAPTACJA_191_SPEC;
  const k = Math.tan((S.roofPitchDeg * Math.PI) / 180);
  const zA = zG + S.atticFloorRelM; // 3.11
  const zKneeIn = zA + S.kneeWallInnerM; // 4.21
  const mainRidgeY = S.rearDepthM + S.mainDepthM / 2; // 7.74
  const salonRidgeX = (S.salonX0 + S.salonX1) / 2; // 7.66
  const garageRidgeX = (S.garageX0 + S.widthM) / 2; // 11.71

  // Wewnętrzne kalenice (spód połaci ocieplonej) liczone od wysokości ścianki kolankowej 1,10 m na licu wew.
  const zMainRidgeIn = zKneeIn + (mainRidgeY - (S.rearDepthM + S.extWallM)) * k; // 7.633
  const zSalonRidgeIn = zKneeIn + (salonRidgeX - (S.salonX0 + S.extWallM)) * k; // 6.509
  const zGarageRidgeIn = zKneeIn + (garageRidgeX - (S.garageX0 + S.extWallM)) * k; // 6.954

  const zMainRidgeOut = zMainRidgeIn + S.roofThicknessM; // 8.133 (+7.98..+8.09 rel. zG)
  const zSalonRidgeOut = zSalonRidgeIn + S.roofThicknessM;
  const zGarageRidgeOut = zGarageRidgeIn + S.roofThicknessM;

  const mainIn = (y) => zMainRidgeIn - k * Math.abs(y - mainRidgeY);
  const mainOut = (y) => zMainRidgeOut - k * Math.abs(y - mainRidgeY);
  const salonIn = (x) => zSalonRidgeIn - k * Math.abs(x - salonRidgeX);
  const salonOut = (x) => zSalonRidgeOut - k * Math.abs(x - salonRidgeX);
  const garageIn = (x) => zGarageRidgeIn - k * Math.abs(x - garageRidgeX);
  const garageOut = (x) => zGarageRidgeOut - k * Math.abs(x - garageRidgeX);

  const innerRoofZ = (x, y) => {
    let z = -Infinity;
    if (y >= S.rearDepthM - 0.8 && y <= S.rearDepthM + S.mainDepthM + 0.8) z = Math.max(z, mainIn(y));
    if (y <= mainRidgeY + 0.01 && x >= S.salonX0 - 0.8 && x <= S.salonX1 + 0.8) z = Math.max(z, salonIn(x));
    if (y >= mainRidgeY - 0.01 && x >= S.garageX0 - 0.8 && x <= S.widthM + 0.8) z = Math.max(z, garageIn(x));
    return z;
  };

  const outerRoofZ = (x, y) => {
    let z = -Infinity;
    if (y >= S.rearDepthM - S.eaveOverhangM - 0.05 && y <= S.rearDepthM + S.mainDepthM + S.eaveOverhangM + 0.05) z = Math.max(z, mainOut(y));
    if (y <= mainRidgeY + 0.01 && x >= S.salonX0 - S.eaveOverhangM - 0.05 && x <= S.salonX1 + S.eaveOverhangM + 0.05) z = Math.max(z, salonOut(x));
    if (y >= mainRidgeY - 0.01 && x >= S.garageX0 - S.eaveOverhangM - 0.05 && x <= S.widthM + S.eaveOverhangM + 0.05) z = Math.max(z, garageOut(x));
    return z;
  };

  // Punkty załamania dachu wzdłuż linii x = const lub y = const (kalenice i kosze)
  const breakPointsY = (x) => {
    const pts = [mainRidgeY];
    // Kosz między dachem głównym a salonowym (y <= mainRidgeY): mainIn(y) = salonIn(x)
    const yValSalon = mainRidgeY - (zMainRidgeIn - salonIn(x)) / k;
    if (yValSalon >= 0 && yValSalon <= mainRidgeY) pts.push(yValSalon);
    // Kosz między dachem głównym a garażowym (y >= mainRidgeY): mainIn(y) = garageIn(x)
    const yValGar = mainRidgeY + (zMainRidgeIn - garageIn(x)) / k;
    if (yValGar >= mainRidgeY && yValGar <= S.depthM) pts.push(yValGar);
    return pts;
  };

  const breakPointsX = (y) => {
    const pts = [];
    if (y <= mainRidgeY) {
      pts.push(salonRidgeX);
      const dx = (zSalonRidgeIn - mainIn(y)) / k;
      if (dx > 0) pts.push(salonRidgeX - dx, salonRidgeX + dx);
    }
    if (y >= mainRidgeY) {
      pts.push(garageRidgeX);
      const dx = (zGarageRidgeIn - mainIn(y)) / k;
      if (dx > 0) pts.push(garageRidgeX - dx, garageRidgeX + dx);
    }
    return pts;
  };

  return {
    k, zG, zGC: zG + S.groundClearM, zA, zKneeIn, zAC: zA + S.atticClearM,
    mainRidgeY, salonRidgeX, garageRidgeX,
    zMainRidgeIn, zSalonRidgeIn, zGarageRidgeIn,
    zMainRidgeOut, zSalonRidgeOut, zGarageRidgeOut,
    mainIn, mainOut, salonIn, salonOut, garageIn, garageOut,
    innerRoofZ, outerRoofZ, breakPointsX, breakPointsY,
  };
}

// Oblicza ramę transformacji działki /191 z istniejącego modelu (garaż z prawej patrząc od drogi).
export function createFelicjeAdaptacja191Frame(house) {
  const floorMeshes = house.meshes.filter((m) => m.kind === 'floor');
  const zG = Math.min(...floorMeshes.flatMap((m) => m.vertices.map((p) => p[2])));
  const first = floorMeshes.find((m) => m.id === 'floor-0-1') || floorMeshes[0];
  const raw = [first.vertices[0][0] - first.vertices[1][0], first.vertices[0][1] - first.vertices[1][1]];
  const rawLen = Math.hypot(...raw);
  const U = [raw[0] / rawLen, raw[1] / rawLen];
  const V = [-U[1], U[0]];
  const all = house.meshes.flatMap((m) => m.vertices);
  const minU = Math.min(...all.map((p) => p[0] * U[0] + p[1] * U[1]));
  const minV = Math.min(...all.map((p) => p[0] * V[0] + p[1] * V[1]));
  const angle = Math.atan2(U[1], U[0]);
  // Katalog (x: 0 kuchnia .. 15.40 garaż, y: 0 ogród .. 17.50 ulica) -> lokalne (u, v):
  // Garaż (x=15.40) na u=0.50 (prawa strona od drogi), front garażu (y=17.50) na v=19.44 (linia zabudowy).
  const u0 = 15.90;
  const v0 = 1.94;
  const toUV = (x, y) => [u0 - x, v0 + y];
  const toWorld = (x, y) => {
    const u = u0 - x;
    const v = v0 + y;
    return [(u + minU) * U[0] + (v + minV) * V[0], (u + minU) * U[1] + (v + minV) * V[1]];
  };
  const worldToCat = ([wx, wy]) => {
    const u = wx * U[0] + wy * U[1] - minU;
    const v = wx * V[0] + wy * V[1] - minV;
    return [u0 - u, v - v0];
  };
  return { zG, U, V, minU, minV, angle, toUV, toWorld, worldToCat };
}

// Model według rzutów G2, z instalacjami OZE i opcjonalną adaptacją stodołową.
// variant: 'catalogue' (domyślny OZE z okapami) lub 'stodola-adapt' (adaptacja stodołowa: dach bezokapowy na rąbek,
// beżowa deska elewacyjna + jasna beżowa cegła, czarne zadaszenie tarasu, głęboka rama szczytowa w wykuszu).
export function addFelicjeAdaptacja191Model({ THREE, scene, house, mats: sharedMats = {}, shellGroup: existingShell, roofWindowsGroup: existingRoofWindows }) {
  const isAdapt = true;
  const S = FELICJE_ADAPTACJA_191_SPEC;
  const frame = createFelicjeAdaptacja191Frame(house);
  const { zG, U, V, angle, toWorld, worldToCat } = frame;
  const roof = createFelicjeAdaptacja191RoofMath(zG);
  const { zGC, zA, zAC, innerRoofZ, outerRoofZ } = roof;

  const shellGroup = existingShell || new THREE.Group();
  if (!existingShell) { shellGroup.name = isAdapt ? 'house-191-adapt' : 'house-191'; scene.add(shellGroup); }

  const interiorGroup = new THREE.Group();
  interiorGroup.name = isAdapt ? 'felicje-191-adapt-interior' : 'felicje-191-interior';
  scene.add(interiorGroup);

  const roofWindowsGroup = existingRoofWindows || new THREE.Group();
  if (!existingRoofWindows) { roofWindowsGroup.name = isAdapt ? 'felicje-191-adapt-roof-windows' : 'felicje-191-roof-windows'; scene.add(roofWindowsGroup); }

  const makeMat = (color, extra = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness: 0.82, metalness: 0, side: THREE.DoubleSide, ...extra });

  // Proceduralne tekstury elewacji (beżowa pionowa deska i jasna beżowa cegła) dla wariantu adaptacji
  const makeCanvasTex = (drawFn, repeatX = 4, repeatY = 2) => {
    if (typeof document === 'undefined' || !THREE.CanvasTexture) return null;
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    drawFn(ctx, 256, 256);
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  const beigeBoardTex = isAdapt ? makeCanvasTex((ctx, w, h) => {
    ctx.fillStyle = '#aea598';
    ctx.fillRect(0, 0, w, h);
    const cols = 16;
    const cw = w / cols;
    for (let i = 0; i < cols; i++) {
      const shade = ((i * 37) % 13) - 6;
      ctx.fillStyle = `rgb(${174 + shade},${165 + shade},${152 + shade})`;
      ctx.fillRect(i * cw + 1, 0, cw - 1, h);
      ctx.fillStyle = 'rgba(58,54,48,0.30)';
      ctx.fillRect(i * cw, 0, 1.5, h);
    }
  }, 5, 2) : null;

  const lightBeigeBrickTex = isAdapt ? makeCanvasTex((ctx, w, h) => {
    ctx.fillStyle = '#cfc7ba';
    ctx.fillRect(0, 0, w, h);
    const rows = 16;
    const cols = 6;
    const rh = h / rows;
    const cw = w / cols;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (cw / 2);
      for (let c = -1; c <= cols; c++) {
        const shade = (((r * 19 + c * 43) % 11) + 11) % 11 - 5;
        ctx.fillStyle = `rgb(${214 + shade},${206 + shade},${194 + shade})`;
        ctx.fillRect(c * cw + off + 1.5, r * rh + 1.5, cw - 3, rh - 2.5);
      }
    }
  }, 3, 3) : null;

  const zelligeBlueTex = isAdapt ? makeCanvasTex((ctx, w, h) => {
    ctx.fillStyle = '#8fa9b4';
    ctx.fillRect(0, 0, w, h);
    const n = 8;
    const s = w / n;
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const v = (((r * 23 + c * 41) % 21) + 21) % 21 - 10;
        ctx.fillStyle = `rgb(${141 + v},${170 + v},${181 + v})`;
        ctx.fillRect(c * s + 1.5, r * s + 1.5, s - 3, s - 3);
      }
    }
  }, 2, 4) : null;

  const bambooTex = isAdapt ? makeCanvasTex((ctx, w, h) => {
    ctx.fillStyle = '#c5a074';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 6) {
      const v = ((y * 13) % 15) - 7;
      ctx.fillStyle = `rgb(${196 + v},${158 + v},${112 + v})`;
      ctx.fillRect(0, y, w, 4);
      ctx.fillStyle = 'rgba(92,65,36,0.32)';
      ctx.fillRect(0, y + 4, w, 2);
    }
  }, 2, 2) : null;

  const calacattaTex = isAdapt ? makeCanvasTex((ctx, w, h) => {
    ctx.fillStyle = '#f3efe8';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(176,144,104,0.38)';
    for (let i = 0; i < 14; i++) {
      ctx.lineWidth = 1.5 + (i % 3) * 1.4;
      ctx.beginPath();
      const y0 = (i * 29) % h;
      ctx.moveTo(0, y0);
      ctx.bezierCurveTo(w * 0.3, (y0 + 35) % h, w * 0.7, (y0 + 80) % h, w, (y0 + 110) % h);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(130,118,104,0.22)';
    for (let i = 0; i < 8; i++) {
      ctx.lineWidth = 1;
      ctx.beginPath();
      const x0 = (i * 37) % w;
      ctx.moveTo(x0, 0);
      ctx.bezierCurveTo((x0 + 50) % w, h * 0.4, (x0 + 20) % w, h * 0.7, (x0 + 90) % w, h);
      ctx.stroke();
    }
  }, 1, 1) : null;

  const travertineTex = isAdapt ? makeCanvasTex((ctx, w, h) => {
    ctx.fillStyle = '#d5c7b2';
    ctx.fillRect(0, 0, w, h);
    const n = 4;
    const s = w / n;
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const v = (((r * 17 + c * 31) % 15) + 15) % 15 - 7;
        ctx.fillStyle = `rgb(${216 + v},${201 + v},${180 + v})`;
        ctx.fillRect(c * s + 2, r * s + 2, s - 4, s - 4);
      }
    }
  }, 4, 4) : null;

  const M = {
    extWall: isAdapt
      ? makeMat(beigeBoardTex ? '#ffffff' : '#aea598', { roughness: 0.86, ...(beigeBoardTex ? { map: beigeBoardTex } : {}) })
      : (sharedMats.plaster191 || makeMat('#c8b28d', { roughness: 0.86 })),
    accentConcrete: isAdapt
      ? makeMat(lightBeigeBrickTex ? '#ffffff' : '#d6cec2', { roughness: 0.88, ...(lightBeigeBrickTex ? { map: lightBeigeBrickTex } : {}) })
      : makeMat('#8d8b86', { roughness: 0.88 }),
    plinth: makeMat(isAdapt ? '#8c8376' : '#6b6c6a', { roughness: 0.9 }),
    intWall: makeMat('#f1eee7', { roughness: 0.85 }),
    ceiling: makeMat('#f4f2ec', { roughness: 0.88 }),
    roofTile: isAdapt ? makeMat('#2b3134', { metalness: 0.38, roughness: 0.44 }) : (sharedMats.roof || makeMat('#384143', { metalness: 0.28, roughness: 0.56 })),
    fascia: makeMat('#202528', { metalness: 0.3, roughness: 0.5 }),
    frame: sharedMats.frame || makeMat('#24292b', { metalness: 0.25, roughness: 0.45 }),
    glass: makeMat('#b9d1ce', { transparent: true, opacity: 0.22, depthWrite: false, roughness: 0.08, metalness: 0.1 }),
    railGlass: makeMat('#b9d1ce', { transparent: true, opacity: 0.28, depthWrite: false, roughness: 0.08 }),
    garageDoor: makeMat('#3a4042', { metalness: 0.25, roughness: 0.5 }),
    frontDoor: makeMat('#2e3336', { metalness: 0.2, roughness: 0.48 }),
    woodFloor: makeMat('#c8a87b', { roughness: 0.72 }),
    tileFloor: makeMat('#dcdad2', { roughness: 0.65 }),
    garageFloor: makeMat('#b8b5ad', { roughness: 0.85 }),
    oak: makeMat('#a67e54', { roughness: 0.7 }),
    fabric: makeMat('#b8b0a0', { roughness: 0.9 }),
    linen: makeMat('#ece5d8', { roughness: 0.88 }),
    charcoal: makeMat('#343b35', { roughness: 0.75 }),
    appliance: makeMat('#e6e6e2', { metalness: 0.2, roughness: 0.4 }),
    steel: makeMat('#4c5452', { metalness: 0.5, roughness: 0.35 }),
    chrome: makeMat('#cfd6d8', { metalness: 0.8, roughness: 0.2 }),
    carPaint: makeMat('#3b4750', { metalness: 0.5, roughness: 0.35 }),
    carPaint2: makeMat('#d8dce0', { metalness: 0.45, roughness: 0.32 }),
    tire: makeMat('#1d2022', { roughness: 0.9 }),
    pergolaWood: makeMat('#8b6b4a', { roughness: 0.78 }),
    curtain: makeMat('#e6dfd2', { roughness: 0.92 }),
    screen: makeMat('#14171a', { metalness: 0.3, roughness: 0.25 }),
    mirror: makeMat('#c7d4d8', { metalness: 0.85, roughness: 0.08 }),
    plantLeaf: makeMat('#4f6b42', { roughness: 0.82 }),
    terracotta: makeMat('#a86e54', { roughness: 0.8 }),
    lampGlow: makeMat('#fff2d4', { emissive: '#ffdf9e', emissiveIntensity: 0.75, roughness: 0.3 }),
    fireGlow: makeMat('#ff7a29', { emissive: '#ff5500', emissiveIntensity: 1.1, roughness: 0.5 }),
    accentBlue: makeMat('#5a7482', { roughness: 0.88 }),
    accentSage: makeMat('#7f917a', { roughness: 0.88 }),
    accentRust: makeMat('#a6634c', { roughness: 0.88 }),
    brass: makeMat('#c49c54', { metalness: 0.72, roughness: 0.28 }),
    cognacLeather: makeMat('#a46a40', { roughness: 0.58 }),
    zelligeBlue: makeMat(zelligeBlueTex ? '#ffffff' : '#8da9b4', { roughness: 0.24, metalness: 0.08, ...(zelligeBlueTex ? { map: zelligeBlueTex } : {}) }),
    bamboo: makeMat(bambooTex ? '#ffffff' : '#c49e70', { roughness: 0.88, ...(bambooTex ? { map: bambooTex } : {}) }),
    marble: makeMat(calacattaTex ? '#ffffff' : '#f1ece3', { roughness: 0.22, metalness: 0.06, ...(calacattaTex ? { map: calacattaTex } : {}) }),
    travertine: makeMat(travertineTex ? '#ffffff' : '#d8cbb7', { roughness: 0.68, ...(travertineTex ? { map: travertineTex } : {}) }),
    boucle: makeMat('#f2ede3', { roughness: 0.94 }),
    creamCab: makeMat('#ede6d9', { roughness: 0.72 }),
    hydrangea: makeMat('#9ab4c9', { roughness: 0.85 }),
    appleGreen: makeMat('#88a64d', { roughness: 0.45 }),
    globeGlass: makeMat('#fff8ea', { transparent: true, opacity: 0.34, depthWrite: false, roughness: 0.06, metalness: 0.1 }),
  };

  const addMesh = (geom, material, parent, name, userData = {}) => {
    const mesh = new THREE.Mesh(geom, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (name) mesh.name = name;
    mesh.userData = { parcel: '191', ...userData };
    parent.add(mesh);
    return mesh;
  };

  const navigation = { obstacles: [], floors: [], ramps: [] };
  const addObstacle = (id, x0, y0, x1, y1, minZ, maxZ, kind) => {
    const [ax0, ax1] = x0 < x1 ? [x0, x1] : [x1, x0];
    const [ay0, ay1] = y0 < y1 ? [y0, y1] : [y1, y0];
    if (ax1 - ax0 < 1e-4 || ay1 - ay0 < 1e-4) return;
    navigation.obstacles.push({
      id: '191-' + id,
      ring: [toWorld(ax0, ay0), toWorld(ax1, ay0), toWorld(ax1, ay1), toWorld(ax0, ay1)],
      minZ,
      maxZ,
      ...(kind ? { kind } : {}),
    });
  };
  const addFloorZone = (id, x0, y0, x1, y1, z) => {
    navigation.floors.push({
      id: '191-' + id,
      ring: [toWorld(x0, y0), toWorld(x1, y0), toWorld(x1, y1), toWorld(x0, y1)],
      z,
    });
  };

  // Pojedyncza pozioma płaszczyzna posadzki/sufitu bez dolnej ściany (eliminuje z-fighting jak w modelu Florydy)
  const flatPlate = (name, x0, y0, x1, y1, z, material, parent = interiorGroup, { room, kind = 'floor', flip = false } = {}) => {
    const p00 = toWorld(x0, y0);
    const p10 = toWorld(x1, y0);
    const p11 = toWorld(x1, y1);
    const p01 = toWorld(x0, y1);
    const verts = [p00[0], p00[1], z, p10[0], p10[1], z, p11[0], p11[1], z, p01[0], p01[1], z];
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geom.setIndex(flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]);
    geom.computeVertexNormals();
    const mesh = addMesh(geom, material, parent, 'felicje-191-' + name, { kind, ...(room ? { room } : {}) });
    mesh.castShadow = false;
    return mesh;
  };

  // Prostopadłościan bez górnej ściany (np. cokół i strop pod posadzką — zero nakładania się z posadzką!)
  const openTopBoxCat = (name, x0, y0, x1, y1, z0, z1, material, parent = shellGroup, { room, kind = 'plinth', solid = false } = {}) => {
    const p00 = toWorld(x0, y0);
    const p10 = toWorld(x1, y0);
    const p11 = toWorld(x1, y1);
    const p01 = toWorld(x0, y1);
    const verts = [
      p00[0], p00[1], z0, p10[0], p10[1], z0, p11[0], p11[1], z0, p01[0], p01[1], z0,
      p00[0], p00[1], z1, p10[0], p10[1], z1, p11[0], p11[1], z1, p01[0], p01[1], z1,
    ];
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    // Tylko dół + 4 boki (bez górnej pokrywy 4-6-5 / 4-7-6!)
    geom.setIndex([
      0, 2, 1, 0, 3, 2,
      0, 1, 5, 0, 5, 4,
      1, 2, 6, 1, 6, 5,
      2, 3, 7, 2, 7, 6,
      3, 0, 4, 3, 4, 7,
    ]);
    geom.computeVertexNormals();
    const mesh = addMesh(geom, material, parent, 'felicje-191-' + name, { kind, ...(room ? { room } : {}) });
    if (solid) addObstacle(name, x0, y0, x1, y1, z0, z1, kind === 'slab' ? 'slab' : undefined);
    return mesh;
  };

  // Prostopadłościan w układzie katalogowym (x0..x1, y0..y1, z0..z1)
  const boxCat = (name, x0, y0, x1, y1, z0, z1, material, parent = interiorGroup, { room, kind = 'furniture', solid = false, castShadow = true } = {}) => {
    const dx = Math.abs(x1 - x0);
    const dy = Math.abs(y1 - y0);
    const dz = Math.abs(z1 - z0);
    if (dx < 1e-4 || dy < 1e-4 || dz < 1e-4) return null;
    const geom = new THREE.BoxGeometry(dx, dy, dz);
    const mesh = addMesh(geom, material, parent, 'felicje-191-' + name, { kind, ...(room ? { room } : {}) });
    mesh.castShadow = castShadow;
    const c = toWorld((x0 + x1) / 2, (y0 + y1) / 2);
    mesh.position.set(c[0], c[1], (z0 + z1) / 2);
    mesh.rotation.z = angle;
    if (solid) addObstacle(name, x0, y0, x1, y1, z0, z1, kind === 'slab' ? 'slab' : undefined);
    return mesh;
  };

  // Zamknięty graniastosłup ściany z opcjonalnym skośnym górnym brzegiem (z1a -> z1b)
  // Dla osi 'x': odcinek (s0..s1) wzdłuż X, grubość wzdłuż Y: [c0, c1]
  // Dla osi 'y': odcinek (s0..s1) wzdłuż Y, grubość wzdłuż X: [c0, c1]
  const wallPrism = (name, axis, s0, s1, c0, c1, z0a, z0b, z1a, z1b, material, parent, userData = {}) => {
    if (s1 - s0 < 1e-4) return null;
    if (Math.max(z1a - z0a, z1b - z0b) < 1e-4) return null;
    const p00 = axis === 'x' ? toWorld(s0, c0) : toWorld(c0, s0);
    const p01 = axis === 'x' ? toWorld(s0, c1) : toWorld(c1, s0);
    const p11 = axis === 'x' ? toWorld(s1, c1) : toWorld(c1, s1);
    const p10 = axis === 'x' ? toWorld(s1, c0) : toWorld(c0, s1);
    const verts = [
      p00[0], p00[1], z0a,
      p01[0], p01[1], z0a,
      p11[0], p11[1], z0b,
      p10[0], p10[1], z0b,
      p00[0], p00[1], Math.max(z0a, z1a),
      p01[0], p01[1], Math.max(z0a, z1a),
      p11[0], p11[1], Math.max(z0b, z1b),
      p10[0], p10[1], Math.max(z0b, z1b),
    ];
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    const len = s1 - s0;
    const hA = Math.max(0.01, z1a - z0a);
    const hB = Math.max(0.01, z1b - z0b);
    const uvs = [
      0, 0, 0, 0, len / 3, 0, len / 3, 0,
      0, hA / 3, 0, hA / 3, len / 3, hB / 3, len / 3, hB / 3,
    ];
    geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geom.setIndex([
      0, 1, 2, 0, 2, 3, // dół
      4, 6, 5, 4, 7, 6, // góra
      0, 4, 5, 0, 5, 1, // koniec s0
      1, 5, 6, 1, 6, 2, // bok c1
      2, 6, 7, 2, 7, 3, // koniec s1
      3, 7, 4, 3, 4, 0, // bok c0
    ]);
    geom.computeVertexNormals();
    return addMesh(geom, material, parent, name, userData);
  };

  // Ściana pełnej grubości z otworami (prostokątnymi lub skośnymi szczytowymi) oraz precyzyjnym docięciem pod dach.
  // openings: [{ s0, s1, z0, z1, z1Fn?, kind: 'window'|'door'|'garage'|'opening', mullions?, transoms?, balcony? }]
  const buildWall = ({
    name, axis, s0, s1, c0, c1, zBot, topFn, openings = [],
    material = M.extWall, parent = shellGroup, kind = 'wall', room, solid = true, breakCoords = [],
  }) => {
    const cMid = (c0 + c1) / 2;
    const sorted = [...openings].sort((a, b) => a.s0 - b.s0);

    // Zbierz wszystkie współrzędne podziału (końce ściany, końce otworów, załamania dachu)
    const cutSet = new Set([s0, s1]);
    for (const op of sorted) {
      if (op.s0 > s0 && op.s0 < s1) cutSet.add(op.s0);
      if (op.s1 > s0 && op.s1 < s1) cutSet.add(op.s1);
    }
    for (const b of breakCoords) {
      if (b > s0 + 1e-4 && b < s1 - 1e-4) cutSet.add(b);
    }
    const cuts = [...cutSet].sort((a, b) => a - b);

    for (let i = 0; i < cuts.length - 1; i++) {
      const a = cuts[i];
      const b = cuts[i + 1];
      if (b - a < 1e-4) continue;
      const mid = (a + b) / 2;
      const ops = sorted.filter((o) => mid >= o.s0 - 1e-5 && mid <= o.s1 + 1e-5).sort((u, v) => u.z0 - v.z0);
      const topA = topFn(a, cMid);
      const topB = topFn(b, cMid);

      if (!ops.length) {
        wallPrism(`${name}-seg-${i}`, axis, a, b, c0, c1, zBot, zBot, topA, topB, material, parent, { kind, ...(room ? { room } : {}) });
        if (solid) {
          const [ox0, oy0, ox1, oy1] = axis === 'x' ? [a, c0, b, c1] : [c0, a, c1, b];
          addObstacle(`${name}-seg-${i}`, ox0, oy0, ox1, oy1, zBot, Math.max(topA, topB));
        }
      } else {
        let curZA = zBot;
        let curZB = zBot;
        for (let oi = 0; oi < ops.length; oi++) {
          const op = ops[oi];
          const tag = `${i}-${oi}`;
          // Pas pełnej ściany / parapet poniżej tego otworu
          if (op.z0 > Math.max(curZA, curZB) + 0.01) {
            wallPrism(`${name}-sill-${tag}`, axis, a, b, c0, c1, curZA, curZB, op.z0, op.z0, material, parent, { kind, ...(room ? { room } : {}) });
            if (solid) {
              const [ox0, oy0, ox1, oy1] = axis === 'x' ? [a, c0, b, c1] : [c0, a, c1, b];
              addObstacle(`${name}-sill-${tag}`, ox0, oy0, ox1, oy1, Math.min(curZA, curZB), op.z0);
            }
          }
          const opTopA = op.z1Fn ? Math.min(topA, op.z1Fn(a)) : Math.min(topA, op.z1);
          const opTopB = op.z1Fn ? Math.min(topB, op.z1Fn(b)) : Math.min(topB, op.z1);
          // Stolarka okienna / drzwiowa (ramy i parapety na odcinkach; sama szyba powstaje raz jako jednolita tafla bez szwów!)
          if (op.kind === 'window' || op.kind === 'gable-window') {
            const fT = 0.09;
            wallPrism(`${name}-fbot-${tag}`, axis, a, b, cMid - fT / 2, cMid + fT / 2, op.z0, op.z0, op.z0 + 0.065, op.z0 + 0.065, M.frame, parent, { kind: 'window-frame' });
            wallPrism(`${name}-ftop-${tag}`, axis, a, b, cMid - fT / 2, cMid + fT / 2, opTopA - 0.065, opTopB - 0.065, opTopA, opTopB, M.frame, parent, { kind: 'window-frame' });
            // Zewnętrzny parapet antracytowy dla okien z parapetem
            if (op.z0 > zBot + 0.20) {
              wallPrism(`${name}-sillcap-${tag}`, axis, a, b, c0 - 0.03, c1 + 0.03, op.z0 - 0.025, op.z0 - 0.025, op.z0 + 0.005, op.z0 + 0.005, M.frame, parent, { kind: 'window-frame' });
            }
            if (Math.abs(a - op.s0) < 1e-3) {
              wallPrism(`${name}-fl-${tag}`, axis, a, a + 0.065, cMid - fT / 2, cMid + fT / 2, op.z0, op.z0, opTopA, opTopA, M.frame, parent, { kind: 'window-frame' });
            }
            if (Math.abs(b - op.s1) < 1e-3) {
              wallPrism(`${name}-fr-${tag}`, axis, b - 0.065, b, cMid - fT / 2, cMid + fT / 2, op.z0, op.z0, opTopB, opTopB, M.frame, parent, { kind: 'window-frame' });
            }
            if (solid && !op.walkable) {
              const [ox0, oy0, ox1, oy1] = axis === 'x' ? [a, c0, b, c1] : [c0, a, c1, b];
              addObstacle(`${name}-win-${tag}`, ox0, oy0, ox1, oy1, op.z0, Math.max(opTopA, opTopB));
            }
          } else if (op.kind === 'garage') {
            // Brama segmentowa 500/225 budowana jako osobny element animowany w sekcji 8b (otwiera się przy zbliżeniu!)
          } else if (op.kind === 'door-frame') {
            const fT = 0.09;
            if (Math.abs(a - op.s0) < 1e-3) wallPrism(`${name}-dl-${tag}`, axis, a, a + 0.06, cMid - fT / 2, cMid + fT / 2, op.z0, op.z0, opTopA, opTopA, M.frame, parent, { kind: 'door-frame' });
            if (Math.abs(b - op.s1) < 1e-3) wallPrism(`${name}-dr-${tag}`, axis, b - 0.06, b, cMid - fT / 2, cMid + fT / 2, op.z0, op.z0, opTopB, opTopB, M.frame, parent, { kind: 'door-frame' });
            wallPrism(`${name}-dt-${tag}`, axis, a, b, cMid - fT / 2, cMid + fT / 2, opTopA - 0.06, opTopB - 0.06, opTopA, opTopB, M.frame, parent, { kind: 'door-frame' });
          }
          curZA = opTopA;
          curZB = opTopB;
        }
        // Nadproże / szczyt powyżej najwyższego otworu
        if (Math.max(topA - curZA, topB - curZB) > 0.01) {
          const id = `${name}-lintel-${i}`;
          wallPrism(id, axis, a, b, c0, c1, curZA, curZB, topA, topB, material, parent, { kind, ...(room ? { room } : {}) });
          if (solid) {
            const [ox0, oy0, ox1, oy1] = axis === 'x' ? [a, c0, b, c1] : [c0, a, c1, b];
            addObstacle(id, ox0, oy0, ox1, oy1, Math.min(curZA, curZB), Math.max(topA, topB));
          }
        }
      }
    }

    // Jednolita tafla szkła dla każdego okna (bez wewnętrznych ścianek końcowych i szwów w osi kalenicy!) + szprosy i balustrady
    for (const op of sorted) {
      if (op.kind === 'window' || op.kind === 'gable-window') {
        const gPts = [op.s0 + 0.03];
        for (const b of breakCoords) {
          if (b > op.s0 + 0.05 && b < op.s1 - 0.05) gPts.push(b);
        }
        gPts.push(op.s1 - 0.03);
        const topOf = (s) => {
          const wTop = topFn(s, cMid);
          return (op.z1Fn ? Math.min(wTop, op.z1Fn(s)) : Math.min(wTop, op.z1)) - 0.03;
        };
        const poly = [
          [gPts[0], op.z0 + 0.03],
          [gPts[gPts.length - 1], op.z0 + 0.03],
          ...[...gPts].reverse().map((s) => [s, topOf(s)]),
        ];
        const verts = [];
        for (let i = 1; i < poly.length - 1; i++) {
          for (const [ps, pz] of [poly[0], poly[i], poly[i + 1]]) {
            const w = axis === 'x' ? toWorld(ps, cMid) : toWorld(cMid, ps);
            verts.push(w[0], w[1], pz);
          }
        }
        const gGeom = new THREE.BufferGeometry();
        gGeom.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
        gGeom.computeVertexNormals();
        const gMesh = addMesh(gGeom, M.glass, parent, `${name}-glass-${op.s0.toFixed(2)}`, { kind: 'window' });
        gMesh.castShadow = false;
        gMesh.renderOrder = 2;
      }
      const fT = 0.06;
      for (const mx of op.mullions || []) {
        const zTop = op.z1Fn ? op.z1Fn(mx) : op.z1;
        wallPrism(`${name}-mul-${mx.toFixed(2)}`, axis, mx - 0.03, mx + 0.03, cMid - fT / 2, cMid + fT / 2, op.z0, op.z0, zTop, zTop, M.frame, parent, { kind: 'window-frame' });
      }
      for (const tz of op.transoms || []) {
        wallPrism(`${name}-tr-${tz.toFixed(2)}`, axis, op.s0, op.s1, cMid - fT / 2, cMid + fT / 2, tz - 0.03, tz - 0.03, tz + 0.03, tz + 0.03, M.frame, parent, { kind: 'window-frame' });
      }
      if (op.balcony) {
        const railPos = op.balcony === 'outer-min' ? c0 + 0.05 : c1 - 0.05;
        const rMesh = wallPrism(`${name}-balc-${op.s0.toFixed(2)}`, axis, op.s0 + 0.04, op.s1 - 0.04, railPos - 0.015, railPos + 0.015, op.z0, op.z0, op.z0 + 1.05, op.z0 + 1.05, M.railGlass, parent, { kind: 'balcony-rail' });
        if (rMesh) { rMesh.castShadow = false; rMesh.renderOrder = 2; }
        wallPrism(`${name}-balctop-${op.s0.toFixed(2)}`, axis, op.s0 + 0.02, op.s1 - 0.02, railPos - 0.025, railPos + 0.025, op.z0 + 1.05, op.z0 + 1.05, op.z0 + 1.09, op.z0 + 1.09, M.frame, parent, { kind: 'balcony-rail' });
      }
    }
  };

  // =========================================================================
  // 1. COKÓŁ I PŁYTA PARTERU (cokół bez górnej pokrywy + pojedyncze rozłączne płyty posadzek = zero z-fightingu!)
  // =========================================================================
  openTopBoxCat('plinth-main', 0, S.rearDepthM, S.widthM, S.rearDepthM + S.mainDepthM, 0, zG, M.plinth, shellGroup, { kind: 'plinth' });
  openTopBoxCat('plinth-salon', S.salonX0, 0, S.salonX1, S.rearDepthM, 0, zG, M.plinth, shellGroup, { kind: 'plinth' });
  openTopBoxCat('plinth-garage', S.garageX0, S.rearDepthM + S.mainDepthM, S.widthM, S.depthM, 0, zG, M.plinth, shellGroup, { kind: 'plinth' });

  // Posadzki parteru (pojedyncze rozłączne płaszczyzny na zG — brak koplanarnych powierzchni!)
  flatPlate('floor-salon-wykusz', 4.92, 0.42, 10.40, 3.66, zG, M.woodFloor, interiorGroup, { room: 'salon' });
  flatPlate('floor-salon-kuchnia', 0.42, 3.66, 10.40, 8.94, zG, M.woodFloor, interiorGroup, { room: 'salon' });
  flatPlate('floor-kuchnia-spizarnia', 0.42, 8.94, 6.46, 11.82, zG, isAdapt ? M.travertine : M.woodFloor, interiorGroup, { room: 'kuchnia' });
  flatPlate('floor-wiatrolap', 6.46, 8.94, 8.30, 12.24, zG, M.tileFloor, interiorGroup, { room: 'wiatrolap' });
  flatPlate('floor-threshold-terrace-n', 0.88, 3.24, 3.68, 3.66, zG, M.woodFloor, interiorGroup, { room: 'salon' });
  flatPlate('floor-threshold-terrace-w', 4.50, 0.70, 4.92, 2.50, zG, M.woodFloor, interiorGroup, { room: 'salon' });
  flatPlate('floor-threshold-kotlownia', 14.98, 7.25, 15.40, 8.30, zG, M.tileFloor, interiorGroup, { room: 'kotlownia' });
  flatPlate('floor-lazienka-kotlownia-s', 8.30, 8.94, 14.98, 10.28, zG, M.tileFloor, interiorGroup, { room: 'lazienka' });
  flatPlate('floor-gabinet', 10.40, 3.66, 14.98, 7.08, zG, M.woodFloor, interiorGroup, { room: 'gabinet' });
  flatPlate('floor-hol-kotlownia-n', 10.40, 7.08, 14.98, 8.94, zG, M.tileFloor, interiorGroup, { room: 'kotlownia' });
  flatPlate('floor-garaz', 8.44, 10.28, 14.98, 17.08, zG, M.garageFloor, interiorGroup, { room: 'garaz' });

  // Strefy chodzenia parteru
  addFloorZone('ground-main', 0.42, 3.66, 14.98, 11.82, zG);
  addFloorZone('ground-salon', 4.92, 0.42, 10.40, 3.66, zG);
  addFloorZone('ground-garage', 8.44, 10.58, 14.98, 17.08, zG);
  addFloorZone('ground-entry-porch', 5.20, 11.82, 8.44, 17.50, zG);
  addFloorZone('ground-pergola-terrace', 0.00, 0.00, 4.92, 3.66, zG);

  // =========================================================================
  // 2. ŚCIANY ZEWNĘTRZNE (pełna grubość 0,42 m, spójne narożniki, docięte pod dach 40°)
  // =========================================================================
  const tE = S.extWallM; // 0.42
  // Górna krawędź ściany schowana pod połacią (uwzględnia spadek dachu 40° na zewnętrznym licu ściany 42 cm!)
  const extRoofTop = (x, y) => Math.min(
    outerRoofZ(x - 0.21, y - 0.21),
    outerRoofZ(x + 0.21, y - 0.21),
    outerRoofZ(x - 0.21, y + 0.21),
    outerRoofZ(x + 0.21, y + 0.21),
  ) - 0.06;

  // 2a. Ściana zachodnia (kuchnia + jadalnia + 2 pokoje na poddaszu): x = 0..0.42, y = 3.24..12.24
  buildWall({
    name: 'ext-west', axis: 'y', s0: S.rearDepthM, s1: S.rearDepthM + S.mainDepthM, c0: 0, c1: tE,
    zBot: zG, topFn: (y) => extRoofTop(0.21, y), breakCoords: [roof.mainRidgeY],
    openings: [
      { s0: 3.86, s1: 7.46, z0: zG, z1: zG + 2.30, kind: 'window', mullions: [5.66] }, // 360/230 salon/jadalnia
      { s0: 9.72, s1: 11.82, z0: zG + 1.00, z1: zG + 2.30, kind: 'window' }, // 210/130 kuchnia narożne
      { s0: 5.40, s1: 7.20, z0: zA, z1: zA + 2.30, kind: 'window', mullions: [6.30], balcony: 'outer-min' }, // 180/230 pokój A
      { s0: 8.28, s1: 10.08, z0: zA, z1: zA + 2.30, kind: 'window', mullions: [9.18], balcony: 'outer-min' }, // 180/230 pokój B
    ],
  });

  // 2b. Ściana wschodnia (gabinet + kotłownia + garaż + pokój prawy + strych): x = 14.98..15.40, y = 3.24..17.50
  buildWall({
    name: 'ext-east', axis: 'y', s0: S.rearDepthM, s1: S.depthM, c0: S.widthM - tE, c1: S.widthM,
    zBot: zG, topFn: (y) => extRoofTop(S.widthM - 0.21, y), breakCoords: roof.breakPointsY(S.widthM - 0.21),
    openings: [
      { s0: 3.66, s1: 4.66, z0: zG + 0.90, z1: zG + 2.30, kind: 'window' }, // 100/140 gabinet
      { s0: 7.25, s1: 8.30, z0: zG, z1: zG + 2.10, kind: 'door-frame', walkable: true }, // 105/210 drzwi kotłownia
      { s0: 6.74, s1: 8.74, z0: zA, z1: zA + 2.40, kind: 'window', mullions: [7.74], balcony: 'outer-max' }, // 200/240 pokój prawy
    ],
  });

  // 2c. Ściana północna (ogrodowa) na zachód od wykusza: y = 3.24..3.66, x = 0.42..4.50
  buildWall({
    name: 'ext-north-west', axis: 'x', s0: tE, s1: S.salonX0, c0: S.rearDepthM, c1: S.rearDepthM + tE,
    zBot: zG, topFn: (x) => extRoofTop(x, S.rearDepthM + 0.21), breakCoords: roof.breakPointsX(S.rearDepthM + 0.21),
    openings: [
      { s0: 0.88, s1: 3.68, z0: zG, z1: zG + 2.30, kind: 'window', mullions: [2.28], walkable: true }, // 280/230 wyjście na taras/pergolę
    ],
  });

  // 2d. Ściana północna (ogrodowa) na wschód od wykusza: y = 3.24..3.66, x = 10.82..14.98
  buildWall({
    name: 'ext-north-east', axis: 'x', s0: S.salonX1, s1: S.widthM - tE, c0: S.rearDepthM, c1: S.rearDepthM + tE,
    zBot: zG, topFn: (x) => extRoofTop(x, S.rearDepthM + 0.21), breakCoords: roof.breakPointsX(S.rearDepthM + 0.21),
    openings: [
      { s0: 12.78, s1: 14.98, z0: zG + 0.90, z1: zG + 2.30, kind: 'window', mullions: [13.88] }, // 220/140 gabinet
    ],
  });

  // 2e. Wykusz salonu — ściana północna szczytowa z wielkim przeszkleniem 460/541: y = 0..0.42, x = 4.50..10.82
  // W adaptacji stodołowej rozdzielone pełnym pasem międzykondygnacyjnym w desce (zG+2.40..zA), jak na wizualizacji.
  buildWall({
    name: 'ext-salon-north', axis: 'x', s0: S.salonX0, s1: S.salonX1, c0: 0, c1: tE,
    zBot: zG, topFn: (x) => extRoofTop(x, 0.21), breakCoords: [roof.salonRidgeX],
    openings: isAdapt ? [
      {
        s0: 5.36, s1: 9.96, z0: zG, z1: zG + 2.40,
        kind: 'window',
        mullions: [6.89, 8.43],
      },
      {
        s0: 5.36, s1: 9.96, z0: zA, z1: zG + 5.41,
        z1Fn: (x) => zG + 5.41 - roof.k * Math.abs(x - roof.salonRidgeX),
        kind: 'gable-window',
        mullions: [6.89, 8.43],
      },
    ] : [
      {
        s0: 5.36, s1: 9.96, z0: zG, z1: zG + 5.41,
        z1Fn: (x) => zG + 5.41 - roof.k * Math.abs(x - roof.salonRidgeX),
        kind: 'gable-window',
        mullions: [6.89, 8.43],
        transoms: [zG + 2.67],
      },
    ],
  });

  // 2f. Wykusz salonu — ściana zachodnia: x = 4.50..4.92, y = 0.42..3.66
  buildWall({
    name: 'ext-salon-west', axis: 'y', s0: tE, s1: S.rearDepthM + tE, c0: S.salonX0, c1: S.salonX0 + tE,
    zBot: zG, topFn: (y) => extRoofTop(S.salonX0 + 0.21, y), breakCoords: roof.breakPointsY(S.salonX0 + 0.21),
    openings: [
      { s0: 0.70, s1: 2.50, z0: zG, z1: zG + 2.30, kind: 'window', mullions: [1.60], walkable: true }, // 180/230 taras
    ],
  });

  // 2g. Wykusz salonu — ściana wschodnia: x = 10.40..10.82, y = 0.42..3.66
  buildWall({
    name: 'ext-salon-east', axis: 'y', s0: tE, s1: S.rearDepthM + tE, c0: S.salonX1 - tE, c1: S.salonX1,
    zBot: zG, topFn: (y) => extRoofTop(S.salonX1 - 0.21, y), breakCoords: roof.breakPointsY(S.salonX1 - 0.21),
    openings: [],
  });

  // 2h. Ściana południowa (frontowa) korpusu głównego: y = 11.82..12.24, x = 0.42..8.02
  buildWall({
    name: 'ext-south-main', axis: 'x', s0: tE, s1: S.garageX0, c0: S.rearDepthM + S.mainDepthM - tE, c1: S.rearDepthM + S.mainDepthM,
    zBot: zG, topFn: (x) => extRoofTop(x, S.rearDepthM + S.mainDepthM - 0.21), breakCoords: roof.breakPointsX(S.rearDepthM + S.mainDepthM - 0.21),
    openings: [
      { s0: 0.42, s1: 3.32, z0: zG + 1.00, z1: zG + 2.30, kind: 'window', mullions: [1.87] }, // 290/130 kuchnia front
      { s0: 6.58, s1: 7.98, z0: zG, z1: zG + 2.10, kind: 'door-frame', walkable: true }, // 140/210 wejście główne
    ],
  });

  // 2i. Garaż — ściana zachodnia (od podcienia wejściowego): x = 8.02..8.44, y = 11.82..17.08
  buildWall({
    name: 'ext-garage-west', axis: 'y', s0: S.rearDepthM + S.mainDepthM - tE, s1: S.depthM - tE, c0: S.garageX0, c1: S.garageX0 + tE,
    zBot: zG, topFn: (y) => extRoofTop(S.garageX0 + 0.21, y), breakCoords: roof.breakPointsY(S.garageX0 + 0.21),
    openings: [
      { s0: 13.00, s1: 13.70, z0: zG, z1: zG + 2.10, kind: 'window' }, // 70/210 garaż okno 1
      { s0: 14.30, s1: 15.00, z0: zG, z1: zG + 2.10, kind: 'window' }, // 70/210 garaż okno 2
    ],
  });

  // 2j. Garaż — ściana południowa frontowa (brama 500/225 + okno szczytowe strychu 500/304): y = 17.08..17.50, x = 8.02..15.40
  buildWall({
    name: 'ext-garage-south', axis: 'x', s0: S.garageX0, s1: S.widthM, c0: S.depthM - tE, c1: S.depthM,
    zBot: zG, topFn: (x) => extRoofTop(x, S.depthM - 0.21), breakCoords: [roof.garageRidgeX],
    openings: [
      { s0: 9.21, s1: 14.21, z0: zG, z1: zG + 2.25, kind: 'garage' }, // 500/225 brama garażowa
      {
        s0: 9.21, s1: 14.21, z0: zA, z1: zA + 3.04,
        z1Fn: (x) => zA + 3.04 - roof.k * Math.abs(x - roof.garageRidgeX),
        kind: 'gable-window',
        mullions: [10.88, 12.54],
      }, // 500/304 strych ocieplony
    ],
  });

  // =========================================================================
  // 3. PODCIEŃ WEJŚCIOWY, PERGOLA OGRODOWA, DETALE ELEWACJI I KOMINY
  // =========================================================================
  // Podcień wejściowy (słup + zadaszenie płaskie łączące garaż z wejściem)
  boxCat('porch-column', 5.10, 16.95, 5.55, 17.40, 0, zG + 2.75, isAdapt ? M.extWall : M.accentConcrete, shellGroup, { kind: 'porch', solid: true });
  boxCat('porch-roof-slab', 5.10, 12.24, 8.02, 17.45, zG + 2.75, zG + 3.18, M.extWall, shellGroup, { kind: 'porch' });
  if (!isAdapt) boxCat('porch-roof-fascia', 5.08, 17.43, 8.04, 17.48, zG + 2.75, zG + 3.15, M.frame, shellGroup, { kind: 'porch' });
  openTopBoxCat('porch-floor-base', 5.10, 12.24, 8.02, 17.45, 0.06, zG, M.plinth, shellGroup, { kind: 'porch' });
  flatPlate('porch-floor', 5.10, 12.24, 8.02, 17.45, zG, M.plinth, shellGroup, { kind: 'porch' });
  // Płyty betonu architektonicznego na elewacji (wg elewacji front/ogród/bok Archon)
  boxCat('cladding-porch-west', 7.99, 12.24, 8.03, 17.08, zG, zG + 2.75, M.accentConcrete, shellGroup, { kind: 'facade-detail' });
  boxCat('cladding-porch-south', 5.55, 12.23, 6.56, 12.26, zG, zG + 2.75, M.accentConcrete, shellGroup, { kind: 'facade-detail' });
  boxCat('cladding-gabinet-n', 12.75, 3.22, 15.00, 3.25, zG, zG + 0.90, M.accentConcrete, shellGroup, { kind: 'facade-detail' });
  buildWall({
    name: 'cladding-east-service', axis: 'y', s0: 4.70, s1: 10.60, c0: 15.39, c1: 15.42,
    zBot: zG, topFn: () => zG + 2.30, material: M.accentConcrete, kind: 'facade-detail', solid: false,
    openings: [{ s0: 7.25, s1: 8.30, z0: zG, z1: zG + 2.10, kind: 'opening' }],
  });

  // Drzwi wejściowe główne (140/210): stałe naświetle boczne 38 cm (skrzydło ruchome tworzy sekcja drzwi animowanych)
  buildWall({
    name: 'entry-sidelight-frame', axis: 'x', s0: 6.58, s1: 6.96, c0: 11.98, c1: 12.08,
    zBot: zG, topFn: () => zG + 2.10, material: M.frame, kind: 'door-frame', solid: false,
    openings: [{ s0: 6.64, s1: 6.90, z0: zG + 0.08, z1: zG + 2.02, kind: 'opening' }],
  });
  boxCat('entry-sidelight-glass', 6.64, 12.01, 6.90, 12.05, zG + 0.08, zG + 2.02, M.glass, shellGroup, { kind: 'window', castShadow: false, solid: true });

  // Zewnętrzne kinkiety elewacyjne (góra/dół, styl działki /193)
  const addSconce = (id, x, y, z = zG + 1.85) => {
    boxCat(`sconce-body-${id}`, x - 0.05, y - 0.05, x + 0.05, y + 0.05, z - 0.12, z + 0.12, M.frame, shellGroup, { kind: 'exterior-light' });
    boxCat(`sconce-glow-${id}`, x - 0.04, y - 0.04, x + 0.04, y + 0.04, z - 0.135, z - 0.12, M.lampGlow, shellGroup, { kind: 'exterior-light', castShadow: false });
  };
  addSconce('garage-l', 8.75, 17.53);
  addSconce('garage-r', 14.65, 17.53);
  addSconce('entry', 6.25, 12.28);
  addSconce('terrace-w', 4.46, 0.25);
  addSconce('terrace-e', 10.86, 0.25);

  // Rynny okapowe i rury spustowe (katalogowe) lub ciemna attyka ukrytej rynny (adaptacja stodołowa)
  if (!isAdapt) {
    boxCat('gutter-north', -0.50, 2.58, 4.45, 2.66, roof.mainOut(2.62) - 0.12, roof.mainOut(2.62) - 0.02, M.frame, shellGroup, { kind: 'gutter' });
    boxCat('gutter-north-e', 10.87, 2.58, 15.90, 2.66, roof.mainOut(2.62) - 0.12, roof.mainOut(2.62) - 0.02, M.frame, shellGroup, { kind: 'gutter' });
    boxCat('gutter-south', -0.50, 12.82, 7.98, 12.90, roof.mainOut(12.86) - 0.12, roof.mainOut(12.86) - 0.02, M.frame, shellGroup, { kind: 'gutter' });
  } else {
    // Ukryta rynna i pas okapowy zlicowany ze ścianą (styl stodoły)
    boxCat('barn-fascia-n-w', -0.04, S.rearDepthM - 0.06, S.salonX0, S.rearDepthM + 0.02, roof.mainOut(S.rearDepthM) - 0.30, roof.mainOut(S.rearDepthM) + 0.02, M.fascia, shellGroup, { kind: 'gutter' });
    boxCat('barn-fascia-n-e', S.salonX1, S.rearDepthM - 0.06, S.widthM + 0.04, S.rearDepthM + 0.02, roof.mainOut(S.rearDepthM) - 0.30, roof.mainOut(S.rearDepthM) + 0.02, M.fascia, shellGroup, { kind: 'gutter' });
    boxCat('barn-fascia-s', -0.04, S.rearDepthM + S.mainDepthM - 0.02, S.garageX0, S.rearDepthM + S.mainDepthM + 0.06, roof.mainOut(S.rearDepthM + S.mainDepthM) - 0.30, roof.mainOut(S.rearDepthM + S.mainDepthM) + 0.02, M.fascia, shellGroup, { kind: 'gutter' });
  }
  for (const [did, dx, dy] of [['nw', -0.05, 3.20], ['sw', -0.05, 12.28], ['ne', 15.45, 3.20], ['se', 15.45, 17.54]]) {
    boxCat(`downspout-${did}`, dx - 0.04, dy - 0.04, dx + 0.04, dy + 0.04, 0, zG + 3.25, M.frame, shellGroup, { kind: 'gutter' });
  }

  // Pergola ogrodowa (katalogowa) LUB czarne zadaszenie tarasowe z drewnianą podbitką + głęboka rama szczytowa wykusza (adaptacja)
  if (!isAdapt) {
    boxCat('pergola-post-nw', 0.20, -0.30, 0.56, 0.06, 0, zG + 2.85, M.accentConcrete, shellGroup, { kind: 'pergola', solid: true });
    boxCat('pergola-post-ne', 4.14, -0.30, 4.50, 0.06, 0, zG + 2.85, M.accentConcrete, shellGroup, { kind: 'pergola', solid: true });
    boxCat('pergola-beam-w', 0.20, -0.30, 0.56, 3.24, zG + 2.75, zG + 3.05, M.extWall, shellGroup, { kind: 'pergola' });
    boxCat('pergola-beam-e', 4.14, -0.30, 4.50, 3.24, zG + 2.75, zG + 3.05, M.extWall, shellGroup, { kind: 'pergola' });
    boxCat('pergola-beam-n', 0.20, -0.30, 4.50, 0.06, zG + 2.75, zG + 3.05, M.extWall, shellGroup, { kind: 'pergola' });
    for (let i = 0; i < 8; i++) {
      const py = 0.20 + i * 0.38;
      boxCat(`pergola-slat-${i}`, 0.56, py, 4.14, py + 0.08, zG + 2.85, zG + 2.98, M.pergolaWood, shellGroup, { kind: 'pergola' });
    }
  } else {
    // Czarna, masywna attyka zadaszenia tarasowego dopasowana do dachu + drewniana podbitka i słup w desce
    boxCat('terrace-canopy-post-nw', 0.20, -0.30, 0.54, 0.04, 0, zG + 2.75, M.extWall, shellGroup, { kind: 'pergola', solid: true });
    boxCat('terrace-canopy-fascia', 0.08, -0.36, 4.52, 3.24, zG + 2.74, zG + 3.22, M.fascia, shellGroup, { kind: 'pergola' });
    flatPlate('terrace-canopy-soffit', 0.22, -0.26, 4.46, 3.20, zG + 2.73, M.pergolaWood, shellGroup, { kind: 'pergola', flip: true });
    for (const [tx, ty] of [[1.4, 1.4], [3.2, 1.4]]) {
      boxCat(`terrace-downlight-${tx}`, tx - 0.07, ty - 0.07, tx + 0.07, ty + 0.07, zG + 2.70, zG + 2.73, M.lampGlow, shellGroup, { kind: 'exterior-light', castShadow: false });
    }
    // Głęboka rama szczytowa (portal 0,72 m przed licem okna wykusza salonu — pełna bryła bezpośrednio pod dachem bez szczeliny!)
    const pD = 0.72;
    const pTop = (x) => roof.salonOut(x) - 0.14;
    const pInner = (x) => roof.salonOut(x) - 0.42;
    wallPrism('portal-salon-west', 'y', -pD, 0, S.salonX0, S.salonX0 + tE, zG, zG, pTop(S.salonX0 + 0.21), pTop(S.salonX0 + 0.21), M.extWall, shellGroup, { kind: 'wall' });
    wallPrism('portal-salon-east', 'y', -pD, 0, S.salonX1 - tE, S.salonX1, zG, zG, pTop(S.salonX1 - 0.21), pTop(S.salonX1 - 0.21), M.extWall, shellGroup, { kind: 'wall' });
    // Górne ramiona portalu (pełna grubość w desce aż pod połać dachu — zero podwójnego dachu!)
    wallPrism('portal-salon-arch-w', 'x', S.salonX0, roof.salonRidgeX, -pD, 0.02, pInner(S.salonX0), pInner(roof.salonRidgeX), pTop(S.salonX0), pTop(roof.salonRidgeX), M.extWall, shellGroup, { kind: 'wall' });
    wallPrism('portal-salon-arch-e', 'x', roof.salonRidgeX, S.salonX1, -pD, 0.02, pInner(roof.salonRidgeX), pInner(S.salonX1), pTop(roof.salonRidgeX), pTop(S.salonX1), M.extWall, shellGroup, { kind: 'wall' });
    // Cienka drewniana podbitka od spodu ramy portalu
    wallPrism('portal-salon-soffit-w', 'x', S.salonX0 + tE, roof.salonRidgeX, -pD + 0.04, 0.01, pInner(S.salonX0 + tE) - 0.02, pInner(roof.salonRidgeX) - 0.02, pInner(S.salonX0 + tE) + 0.01, pInner(roof.salonRidgeX) + 0.01, M.pergolaWood, shellGroup, { kind: 'pergola' });
    wallPrism('portal-salon-soffit-e', 'x', roof.salonRidgeX, S.salonX1 - tE, -pD + 0.04, 0.01, pInner(roof.salonRidgeX) - 0.02, pInner(S.salonX1 - tE) - 0.02, pInner(roof.salonRidgeX) + 0.01, pInner(S.salonX1 - tE) + 0.01, M.pergolaWood, shellGroup, { kind: 'pergola' });
  }
  // Zestaw wypoczynkowy pod pergolą i 2 leżaki na tarasie (wg rzutu parteru)
  boxCat('terrace-sofa-w', 0.85, 0.25, 1.65, 2.05, zG, zG + 0.42, M.linen, shellGroup, { kind: 'terrace-furniture' });
  boxCat('terrace-sofa-w-back', 0.85, 0.25, 1.02, 2.05, zG + 0.42, zG + 0.78, M.linen, shellGroup, { kind: 'terrace-furniture' });
  boxCat('terrace-sofa-e', 3.05, 0.25, 3.85, 2.05, zG, zG + 0.42, M.linen, shellGroup, { kind: 'terrace-furniture' });
  boxCat('terrace-sofa-e-back', 3.68, 0.25, 3.85, 2.05, zG + 0.42, zG + 0.78, M.linen, shellGroup, { kind: 'terrace-furniture' });
  boxCat('terrace-table', 1.95, 0.65, 2.75, 1.65, zG, zG + 0.38, M.pergolaWood, shellGroup, { kind: 'terrace-furniture' });
  boxCat('terrace-chair-s', 1.95, 2.05, 2.75, 2.70, zG, zG + 0.42, M.linen, shellGroup, { kind: 'terrace-furniture' });
  for (const [li, ly] of [[0, -1.55], [1, -0.75]]) {
    boxCat(`lounger-${li}`, 6.80, ly, 8.75, ly + 0.68, zG, zG + 0.32, M.pergolaWood, shellGroup, { kind: 'terrace-furniture' });
    boxCat(`lounger-pad-${li}`, 6.85, ly + 0.04, 8.70, ly + 0.64, zG + 0.32, zG + 0.40, M.linen, shellGroup, { kind: 'terrace-furniture' });
  }

  // Adaptacja na wariant "Dom w felicjach 4 (G2E) OZE" (pompa ciepła + rekuperacja):
  // usunięto komin kotłowni i komin wentylacyjny — na dachu zostaje tylko 1 komin kominkowy w salonie.
  const addChimney = (id, x0, y0, x1, y1, zBot, zTop, solid = false) => {
    boxCat(`chimney-${id}`, x0, y0, x1, y1, zBot, zTop, isAdapt ? M.fascia : M.accentConcrete, shellGroup, { kind: 'chimney', solid });
    boxCat(`chimney-cap-${id}`, x0 - 0.05, y0 - 0.05, x1 + 0.05, y1 + 0.05, zTop, zTop + 0.08, M.frame, shellGroup, { kind: 'chimney' });
    boxCat(`chimney-flue-${id}`, (x0 + x1) / 2 - 0.10, (y0 + y1) / 2 - 0.10, (x0 + x1) / 2 + 0.10, (y0 + y1) / 2 + 0.10, zTop + 0.08, zTop + 0.24, M.steel, shellGroup, { kind: 'chimney' });
  };
  addChimney('fireplace', 9.85, 5.45, 10.40, 6.20, zG, roof.zMainRidgeOut + 0.52, true);

  // Zewnętrzna jednostka pompy ciepła (powietrze-woda) na postumencie przy ścianie kotłowni + czerpnia/wyrzutnia rekuperacji
  boxCat('heatpump-pad', 15.52, 8.65, 16.08, 9.85, 0, 0.10, M.plinth, shellGroup, { kind: 'exterior-equipment', solid: true });
  boxCat('heatpump-unit', 15.58, 8.75, 16.02, 9.75, 0.10, 1.28, M.charcoal, shellGroup, { kind: 'exterior-equipment', solid: true });
  boxCat('heatpump-grille', 16.01, 8.90, 16.04, 9.60, 0.28, 1.12, M.screen, shellGroup, { kind: 'exterior-equipment' });
  boxCat('heatpump-pipe', 15.40, 9.18, 15.58, 9.32, 0.35, 0.50, M.frame, shellGroup, { kind: 'exterior-equipment' });
  boxCat('hrv-intake', 15.40, 6.20, 15.48, 6.48, zG + 1.95, zG + 2.23, M.steel, shellGroup, { kind: 'exterior-equipment' });
  boxCat('hrv-exhaust', 15.40, 6.65, 15.48, 6.93, zG + 1.95, zG + 2.23, M.steel, shellGroup, { kind: 'exterior-equipment' });

  // Podbitka drewniana podcienia wejściowego, oprawy sufitowe i donice przy wejściu i pergoli
  flatPlate('porch-soffit-wood', 5.20, 12.26, 7.98, 17.38, zG + 2.74, M.pergolaWood, shellGroup, { kind: 'porch', flip: true });
  for (const py of [13.5, 15.6]) {
    boxCat(`porch-downlight-${py}`, 6.50, py - 0.08, 6.72, py + 0.08, zG + 2.71, zG + 2.74, M.lampGlow, shellGroup, { kind: 'exterior-light', castShadow: false });
  }
  // Donice zewnętrzne z trawami ozdobnymi przy wejściu i pergoli
  for (const [pid, px, py] of [['entry-1', 5.75, 16.70], ['entry-2', 5.75, 15.80], ['pergola-1', 0.15, 0.35], ['pergola-2', 4.55, -0.45]]) {
    boxCat(`ext-pot-${pid}`, px - 0.22, py - 0.22, px + 0.22, py + 0.22, zG, zG + 0.45, M.charcoal, shellGroup, { kind: 'terrace-furniture' });
    boxCat(`ext-grass-${pid}`, px - 0.26, py - 0.26, px + 0.26, py + 0.26, zG + 0.45, zG + 0.92, M.plantLeaf, shellGroup, { kind: 'terrace-furniture' });
  }

  // =========================================================================
  // 4. DACH 40° — 3 KRZYŻUJĄCE SIĘ DACHY DWUSPADOWE Z DOKŁADNYMI KOSZAMI
  // =========================================================================
  const hProj = 1.18 * Math.cos((S.roofPitchDeg * Math.PI) / 180);
  const skylights = [
    { id: 'north-pokoj-a', slope: 'main-north', x0: 2.73, x1: 3.67, y0: 4.10, y1: 4.10 + hProj },
    { id: 'north-garderoba', slope: 'main-north', x0: 12.61, x1: 13.39, y0: 4.10, y1: 4.10 + hProj },
    { id: 'south-pokoj-b', slope: 'main-south', x0: 2.73, x1: 3.67, y0: 10.45, y1: 10.45 + hProj },
    { id: 'south-lazienka', slope: 'main-south', x0: 6.03, x1: 6.97, y0: 10.45, y1: 10.45 + hProj },
    { id: 'west-strych', slope: 'garage-west', x0: 8.95, x1: 8.95 + hProj, y0: 13.80, y1: 14.58 },
  ];

  const roofCells = (x0, x1, y0, y1, openings) => {
    const xs = [...new Set([x0, x1, ...openings.flatMap(w => [w.x0, w.x1])])].sort((a, b) => a - b);
    const ys = [...new Set([y0, y1, ...openings.flatMap(w => [w.y0, w.y1])])].sort((a, b) => a - b);
    const cells = [];
    for (let i = 1; i < xs.length; i++) {
      const left = xs[i - 1], right = xs[i];
      for (let j = 1; j < ys.length; j++) {
        const bottom = ys[j - 1], top = ys[j];
        if (openings.some(w => left >= w.x0 && right <= w.x1 && bottom >= w.y0 && top <= w.y1)) continue;
        cells.push([[left, bottom], [right, bottom], [right, top], [left, top]]);
      }
    }
    return cells;
  };

  // Analityczne przycinanie wielokąta do półpłaszczyzny ownZ(x,y) >= otherZ(x,y) — idealnie proste kosze bez schodkowania!
  const clipPolyToHigher = (poly, ownZ, otherZ) => {
    if (!poly.length) return [];
    const out = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % poly.length];
      const da = ownZ(a[0], a[1]) - otherZ(a[0], a[1]);
      const db = ownZ(b[0], b[1]) - otherZ(b[0], b[1]);
      const inA = da >= -1e-6;
      const inB = db >= -1e-6;
      if (inA) out.push(a);
      if (inA !== inB && Math.abs(da - db) > 1e-9) {
        const t = da / (da - db);
        out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      }
    }
    return out;
  };

  // Buduje połać dachu jako gruby płat (góra + spód) docięty analitycznie w koszach (zero schodkowania i z-fightingu).
  const buildClippedRoofPlane = (name, x0, x1, y0, y1, ownZ, clipFns, thick, material, parent, { lining = false } = {}) => {
    const openings = skylights.filter(w => name === (lining ? 'lining-' : 'roof-') + w.slope);
    let polys = roofCells(x0, x1, y0, y1, openings);
    // Podziel prostokąt wzdłuż linii kalenic/krawędzi innych połaci, aby funkcje były liniowe na każdym kawałku
    for (const clip of clipFns) {
      if (clip.splitX !== undefined) {
        const next = [];
        for (const p of polys) {
          const left = clipPolyToHigher(p, (x) => clip.splitX - x, () => 0);
          const right = clipPolyToHigher(p, (x) => x - clip.splitX, () => 0);
          if (left.length >= 3) next.push(left);
          if (right.length >= 3) next.push(right);
        }
        polys = next;
      } else if (clip.splitY !== undefined) {
        const next = [];
        for (const p of polys) {
          const top = clipPolyToHigher(p, (_, y) => clip.splitY - y, () => 0);
          const bot = clipPolyToHigher(p, (_, y) => y - clip.splitY, () => 0);
          if (top.length >= 3) next.push(top);
          if (bot.length >= 3) next.push(bot);
        }
        polys = next;
      } else if (clip.otherZ) {
        const next = [];
        for (const p of polys) {
          const c = p.reduce((acc, q) => [acc[0] + q[0] / p.length, acc[1] + q[1] / p.length], [0, 0]);
          if (clip.inBox && !clip.inBox(c[0], c[1])) {
            next.push(p);
          } else {
            const clipped = clipPolyToHigher(p, ownZ, clip.otherZ);
            if (clipped.length >= 3) next.push(clipped);
          }
        }
        polys = next;
      }
    }
    const pos = [];
    const pushTri = (p1, p2, p3, dz) => {
      for (const p of [p1, p2, p3]) {
        const w = toWorld(p[0], p[1]);
        pos.push(w[0], w[1], ownZ(p[0], p[1]) + dz);
      }
    };
    for (const p of polys) {
      for (let i = 1; i < p.length - 1; i++) {
        if (lining) {
          pushTri(p[0], p[i + 1], p[i], 0);
        } else {
          pushTri(p[0], p[i], p[i + 1], 0);
          pushTri(p[0], p[i + 1], p[i], -thick);
        }
      }
    }
    if (!pos.length) return null;
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geom.computeVertexNormals();
    const mesh = addMesh(geom, material, parent, name, { kind: lining ? 'roof-lining' : 'roof' });
    if (lining) mesh.castShadow = false;
    return mesh;
  };

  const gOver = isAdapt ? 0.04 : S.gableOverhangM; // 0.04 bezokapowa stodoła vs 0.50 katalog
  const eOver = isAdapt ? 0.04 : S.eaveOverhangM;  // 0.04 bezokapowa stodoła vs 0.62 katalog
  const salonFrontOver = isAdapt ? 0.76 : gOver;   // w adaptacji dach wykusza przykrywa głęboką ramę szczytową (0,72 m)
  const rThick = 0.24;

  // Dach główny — połać północna (ogrodowa) i południowa (frontowa)
  buildClippedRoofPlane('roof-main-north', -gOver, S.widthM + gOver, S.rearDepthM - eOver, roof.mainRidgeY,
    (_, y) => roof.mainOut(y),
    [
      { splitX: S.salonX0 - eOver },
      { splitX: roof.salonRidgeX },
      { splitX: S.salonX1 + eOver },
      { inBox: (x) => x >= S.salonX0 - eOver && x <= roof.salonRidgeX, otherZ: (x) => roof.zSalonRidgeOut - roof.k * (roof.salonRidgeX - x) },
      { inBox: (x) => x >= roof.salonRidgeX && x <= S.salonX1 + eOver, otherZ: (x) => roof.zSalonRidgeOut - roof.k * (x - roof.salonRidgeX) },
    ],
    rThick, M.roofTile, shellGroup);

  buildClippedRoofPlane('roof-main-south', -gOver, S.widthM + gOver, roof.mainRidgeY, S.rearDepthM + S.mainDepthM + eOver,
    (_, y) => roof.mainOut(y),
    [
      { splitX: S.garageX0 - eOver },
      { splitX: roof.garageRidgeX },
      { splitX: S.widthM + eOver },
      { inBox: (x) => x >= S.garageX0 - eOver && x <= roof.garageRidgeX, otherZ: (x) => roof.zGarageRidgeOut - roof.k * (roof.garageRidgeX - x) },
      { inBox: (x) => x >= roof.garageRidgeX && x <= S.widthM + eOver, otherZ: (x) => roof.zGarageRidgeOut - roof.k * (x - roof.garageRidgeX) },
    ],
    rThick, M.roofTile, shellGroup);

  // Dach wykusza salonu — połać zachodnia i wschodnia
  buildClippedRoofPlane('roof-salon-west', S.salonX0 - eOver, roof.salonRidgeX, -salonFrontOver, roof.mainRidgeY,
    (x) => roof.zSalonRidgeOut - roof.k * (roof.salonRidgeX - x),
    [
      { splitY: S.rearDepthM - eOver },
      { inBox: (_, y) => y >= S.rearDepthM - eOver, otherZ: (_, y) => roof.mainOut(y) },
    ],
    rThick, M.roofTile, shellGroup);

  buildClippedRoofPlane('roof-salon-east', roof.salonRidgeX, S.salonX1 + eOver, -salonFrontOver, roof.mainRidgeY,
    (x) => roof.zSalonRidgeOut - roof.k * (x - roof.salonRidgeX),
    [
      { splitY: S.rearDepthM - eOver },
      { inBox: (_, y) => y >= S.rearDepthM - eOver, otherZ: (_, y) => roof.mainOut(y) },
    ],
    rThick, M.roofTile, shellGroup);

  // Dach garażu (nad strychem ocieplonym) — połać zachodnia i wschodnia
  buildClippedRoofPlane('roof-garage-west', S.garageX0 - eOver, roof.garageRidgeX, roof.mainRidgeY, S.depthM + gOver,
    (x) => roof.zGarageRidgeOut - roof.k * (roof.garageRidgeX - x),
    [
      { splitY: S.rearDepthM + S.mainDepthM + eOver },
      { inBox: (_, y) => y <= S.rearDepthM + S.mainDepthM + eOver, otherZ: (_, y) => roof.mainOut(y) },
    ],
    rThick, M.roofTile, shellGroup);

  buildClippedRoofPlane('roof-garage-east', roof.garageRidgeX, S.widthM + eOver, roof.mainRidgeY, S.depthM + gOver,
    (x) => roof.zGarageRidgeOut - roof.k * (x - roof.garageRidgeX),
    [
      { splitY: S.rearDepthM + S.mainDepthM + eOver },
      { inBox: (_, y) => y <= S.rearDepthM + S.mainDepthM + eOver, otherZ: (_, y) => roof.mainOut(y) },
    ],
    rThick, M.roofTile, shellGroup);

  // Rąbki stojące blachy (adaptacja stodołowa) — pionowe żebra co 0,58 m wzdłuż spadku każdej połaci
  if (isAdapt) {
    const drawSeamSegment = (name, x0, y0, x1, y1, zFn) => {
      const a = toWorld(x0, y0);
      const b = toWorld(x1, y1);
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const len = Math.hypot(dx, dy);
      if (len < 0.15) return;
      const nx = (-dy / len) * 0.015;
      const ny = (dx / len) * 0.015;
      const za = zFn(x0, y0);
      const zb = zFn(x1, y1);
      const h = 0.045;
      const v = [
        a[0] + nx, a[1] + ny, za, a[0] - nx, a[1] - ny, za, b[0] - nx, b[1] - ny, zb, b[0] + nx, b[1] + ny, zb,
        a[0] + nx, a[1] + ny, za + h, a[0] - nx, a[1] - ny, za + h, b[0] - nx, b[1] - ny, zb + h, b[0] + nx, b[1] + ny, zb + h,
      ];
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
      g.setIndex([4, 6, 5, 4, 7, 6, 1, 5, 6, 1, 6, 2, 3, 7, 4, 3, 4, 0]);
      g.computeVertexNormals();
      const m = addMesh(g, M.fascia, shellGroup, 'seam-' + name, { kind: 'roof' });
      m.castShadow = false;
    };
    const addSeamRib = (name, x0, y0, x1, y1, zFn) => {
      const vertical = x0 === x1;
      const windows = skylights.filter(w => vertical ? x0 >= w.x0 - 0.015 && x0 <= w.x1 + 0.015 : y0 >= w.y0 - 0.015 && y0 <= w.y1 + 0.015);
      const intervals = windows.map(w => vertical ? [w.y0, w.y1] : [w.x0, w.x1]).sort((a, b) => a[0] - b[0]);
      let cursor = vertical ? y0 : x0;
      const end = vertical ? y1 : x1;
      const draw = (a, b) => {
        if (b <= a) return;
        if (vertical) drawSeamSegment(name + '-' + a.toFixed(2), x0, a, x1, b, zFn);
        else drawSeamSegment(name + '-' + a.toFixed(2), a, y0, b, y1, zFn);
      };
      for (const [from, to] of intervals) {
        if (to <= cursor || from >= end) continue;
        draw(cursor, from);
        cursor = Math.max(cursor, to);
      }
      draw(cursor, end);
    };
    const step = 0.58;
    // Połać główna północna i południowa
    for (let x = 0.25; x <= S.widthM - 0.20; x += step) {
      let yStartN = S.rearDepthM - eOver;
      if (x > S.salonX0 - eOver && x < S.salonX1 + eOver) {
        yStartN = Math.max(yStartN, roof.mainRidgeY - (roof.zMainRidgeOut - roof.salonOut(x)) / roof.k);
      }
      if (yStartN < roof.mainRidgeY - 0.15) addSeamRib(`mn-${x.toFixed(1)}`, x, yStartN, x, roof.mainRidgeY, (_, y) => roof.mainOut(y));
      let yEndS = S.rearDepthM + S.mainDepthM + eOver;
      if (x > S.garageX0 - eOver && x < S.widthM + eOver) {
        yEndS = Math.min(yEndS, roof.mainRidgeY + (roof.zMainRidgeOut - roof.garageOut(x)) / roof.k);
      }
      if (yEndS > roof.mainRidgeY + 0.15) addSeamRib(`ms-${x.toFixed(1)}`, x, roof.mainRidgeY, x, yEndS, (_, y) => roof.mainOut(y));
    }
    // Połacie wykusza salonu
    for (let y = -salonFrontOver + 0.20; y < roof.mainRidgeY - 0.20; y += step) {
      const dx = y > S.rearDepthM - eOver ? (roof.zSalonRidgeOut - roof.mainOut(y)) / roof.k : (S.salonX1 - S.salonX0) / 2 + eOver;
      const xW = Math.max(S.salonX0 - eOver, roof.salonRidgeX - dx);
      const xE = Math.min(S.salonX1 + eOver, roof.salonRidgeX + dx);
      if (roof.salonRidgeX - xW > 0.15) addSeamRib(`sw-${y.toFixed(1)}`, xW, y, roof.salonRidgeX, y, (x) => roof.salonOut(x));
      if (xE - roof.salonRidgeX > 0.15) addSeamRib(`se-${y.toFixed(1)}`, roof.salonRidgeX, y, xE, y, (x) => roof.salonOut(x));
    }
    // Połacie garażu
    for (let y = roof.mainRidgeY + 0.40; y <= S.depthM + gOver - 0.20; y += step) {
      const dx = y < S.rearDepthM + S.mainDepthM + eOver ? (roof.zGarageRidgeOut - roof.mainOut(y)) / roof.k : (S.widthM - S.garageX0) / 2 + eOver;
      const xW = Math.max(S.garageX0 - eOver, roof.garageRidgeX - dx);
      const xE = Math.min(S.widthM + eOver, roof.garageRidgeX + dx);
      if (roof.garageRidgeX - xW > 0.15) addSeamRib(`gw-${y.toFixed(1)}`, xW, y, roof.garageRidgeX, y, (x) => roof.garageOut(x));
      if (xE - roof.garageRidgeX > 0.15) addSeamRib(`ge-${y.toFixed(1)}`, roof.garageRidgeX, y, xE, y, (x) => roof.garageOut(x));
    }
  }

  // Wewnętrzne białe podszycie połaci dachu (analityczne kosze — NIE przecina pustki nad salonem!)
  buildClippedRoofPlane('lining-main-north', tE, S.widthM - tE, S.rearDepthM + tE, roof.mainRidgeY,
    (_, y) => roof.mainIn(y),
    [
      { splitX: S.salonX0 + tE },
      { splitX: roof.salonRidgeX },
      { splitX: S.salonX1 - tE },
      { inBox: (x) => x >= S.salonX0 + tE && x <= roof.salonRidgeX, otherZ: (x) => roof.zSalonRidgeIn - roof.k * (roof.salonRidgeX - x) },
      { inBox: (x) => x >= roof.salonRidgeX && x <= S.salonX1 - tE, otherZ: (x) => roof.zSalonRidgeIn - roof.k * (x - roof.salonRidgeX) },
    ],
    0, M.ceiling, interiorGroup, { lining: true });

  buildClippedRoofPlane('lining-main-south', tE, S.widthM - tE, roof.mainRidgeY, S.rearDepthM + S.mainDepthM - tE,
    (_, y) => roof.mainIn(y),
    [
      { splitX: S.garageX0 + tE },
      { splitX: roof.garageRidgeX },
      { inBox: (x) => x >= S.garageX0 + tE && x <= roof.garageRidgeX, otherZ: (x) => roof.zGarageRidgeIn - roof.k * (roof.garageRidgeX - x) },
      { inBox: (x) => x >= roof.garageRidgeX && x <= S.widthM - tE, otherZ: (x) => roof.zGarageRidgeIn - roof.k * (x - roof.garageRidgeX) },
    ],
    0, M.ceiling, interiorGroup, { lining: true });

  buildClippedRoofPlane('lining-salon-west', S.salonX0 + tE, roof.salonRidgeX, tE, roof.mainRidgeY,
    (x) => roof.zSalonRidgeIn - roof.k * (roof.salonRidgeX - x),
    [
      { splitY: S.rearDepthM + tE },
      { inBox: (_, y) => y >= S.rearDepthM + tE, otherZ: (_, y) => roof.mainIn(y) },
    ],
    0, M.ceiling, interiorGroup, { lining: true });

  buildClippedRoofPlane('lining-salon-east', roof.salonRidgeX, S.salonX1 - tE, tE, roof.mainRidgeY,
    (x) => roof.zSalonRidgeIn - roof.k * (x - roof.salonRidgeX),
    [
      { splitY: S.rearDepthM + tE },
      { inBox: (_, y) => y >= S.rearDepthM + tE, otherZ: (_, y) => roof.mainIn(y) },
    ],
    0, M.ceiling, interiorGroup, { lining: true });

  buildClippedRoofPlane('lining-garage-west', S.garageX0 + tE, roof.garageRidgeX, roof.mainRidgeY, S.depthM - tE,
    (x) => roof.zGarageRidgeIn - roof.k * (roof.garageRidgeX - x),
    [
      { splitY: S.rearDepthM + S.mainDepthM - tE },
      { inBox: (_, y) => y <= S.rearDepthM + S.mainDepthM - tE, otherZ: (_, y) => roof.mainIn(y) },
    ],
    0, M.ceiling, interiorGroup, { lining: true });

  buildClippedRoofPlane('lining-garage-east', roof.garageRidgeX, S.widthM - tE, roof.mainRidgeY, S.depthM - tE,
    (x) => roof.zGarageRidgeIn - roof.k * (x - roof.garageRidgeX),
    [
      { splitY: S.rearDepthM + S.mainDepthM - tE },
      { inBox: (_, y) => y <= S.rearDepthM + S.mainDepthM - tE, otherZ: (_, y) => roof.mainIn(y) },
    ],
    0, M.ceiling, interiorGroup, { lining: true });

  // Gąsiory kalenicowe na wszystkich 3 kalenicach (główna, salon, garaż)
  boxCat('ridge-main', -gOver, roof.mainRidgeY - 0.10, S.widthM + gOver, roof.mainRidgeY + 0.10, roof.zMainRidgeOut - 0.04, roof.zMainRidgeOut + 0.09, M.fascia, shellGroup, { kind: 'roof' });
  boxCat('ridge-salon', roof.salonRidgeX - 0.10, -salonFrontOver, roof.salonRidgeX + 0.10, roof.mainRidgeY - (roof.zMainRidgeOut - roof.zSalonRidgeOut) / roof.k, roof.zSalonRidgeOut - 0.04, roof.zSalonRidgeOut + 0.09, M.fascia, shellGroup, { kind: 'roof' });
  boxCat('ridge-garage', roof.garageRidgeX - 0.10, roof.mainRidgeY + (roof.zMainRidgeOut - roof.zGarageRidgeOut) / roof.k, roof.garageRidgeX + 0.10, S.depthM + gOver, roof.zGarageRidgeOut - 0.04, roof.zGarageRidgeOut + 0.09, M.fascia, shellGroup, { kind: 'roof' });

  // 5 okien dachowych na połaciach z pełną ramą 3D (wg rzutu poddasza i sytuacji)
  const addRoofWindow = (id, x0, y0, x1, y1, zFn) => {
    const corners = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([cx, cy]) => {
      const w = toWorld(cx, cy);
      return [w[0], w[1], zFn(cx, cy) + 0.045];
    });
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(corners.flat(), 3));
    geom.setIndex([0, 1, 2, 0, 2, 3]);
    geom.computeVertexNormals();
    const gMesh = addMesh(geom, M.glass, roofWindowsGroup, 'felicje4-rw-' + id, { kind: 'roof-window' });
    gMesh.castShadow = false;
    // Gruba antracytowa rama 3D okna dachowego (4 listwy obwodowe)
    const fr = 0.06;
    const frameBars = [
      [x0 - fr, y0 - fr, x1 + fr, y0 + fr],
      [x0 - fr, y1 - fr, x1 + fr, y1 + fr],
      [x0 - fr, y0, x0 + fr, y1],
      [x1 - fr, y0, x1 + fr, y1],
    ];
    frameBars.forEach(([bx0, by0, bx1, by1], bi) => {
      const bc = [[bx0, by0], [bx1, by0], [bx1, by1], [bx0, by1]].map(([cx, cy]) => {
        const w = toWorld(cx, cy);
        return [w[0], w[1], zFn(cx, cy) + 0.06];
      });
      const bg = new THREE.BufferGeometry();
      bg.setAttribute('position', new THREE.Float32BufferAttribute(bc.flat(), 3));
      bg.setIndex([0, 1, 2, 0, 2, 3]);
      bg.computeVertexNormals();
      const bm = addMesh(bg, M.frame, roofWindowsGroup, `felicje4-rw-frame-${id}-${bi}`, { kind: 'roof-window-frame' });
      bm.castShadow = false;
    });
  };
  for (const { id, slope, x0, y0, x1, y1 } of skylights) {
    const roofHeight = slope === 'garage-west' ? (x) => roof.garageOut(x) : (_, y) => roof.mainOut(y);
    addRoofWindow(id, x0, y0, x1, y1, roofHeight);
  }

  // Instalacja fotowoltaiczna (17 × 500 Wp = 8,5 kWp) na słonecznych połaciach SW (223,5°) i SE (133,5°) — z pominięciem okien, koszy i komina
  const pvGlassMat = makeMat('#1d2732', { roughness: 0.24, metalness: 0.22 });
  const pvFrameMat = makeMat('#2c3133', { roughness: 0.44, metalness: 0.60 });
  const addPvPanel = (id, x0, y0, x1, y1, zFn) => {
    const zOff = 0.085;
    const mkQuad = (ax0, ay0, ax1, ay1, dz, mat, suffix) => {
      const c = [[ax0, ay0], [ax1, ay0], [ax1, ay1], [ax0, ay1]].map(([cx, cy]) => {
        const w = toWorld(cx, cy);
        return [w[0], w[1], zFn(cx, cy) + dz];
      });
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(c.flat(), 3));
      g.setIndex([0, 1, 2, 0, 2, 3]);
      g.computeVertexNormals();
      const m = addMesh(g, mat, shellGroup, `felicje4-pv-${id}-${suffix}`, { kind: 'roof' });
      m.castShadow = true;
    };
    mkQuad(x0, y0, x1, y1, zOff, pvFrameMat, 'frame');
    const ins = 0.028;
    mkQuad(x0 + ins, y0 + ins, x1 - ins, y1 - ins, zOff + 0.012, pvGlassMat, 'cell');
  };
  const pvRun = 1.76 * Math.cos((S.roofPitchDeg * Math.PI) / 180); // ~1,35 m rzutu poziomego (moduł 1134 × 1760 mm)
  const pvW = 1.134, pvStep = 1.17;
  // 1) Główna połać ogrodowa SW: 8 modułów przy kalenicy, dwa niżej poza koszem wykusza.
  for (let i = 0; i < 5; i++) {
    const px = 0.85 + i * pvStep;
    addPvPanel(`sw-l-${i}`, px, 7.52 - pvRun, px + pvW, 7.52, (_, y) => roof.mainOut(y));
  }
  for (let i = 0; i < 3; i++) {
    const px = 10.72 + i * pvStep;
    addPvPanel(`sw-r-${i}`, px, 7.52 - pvRun, px + pvW, 7.52, (_, y) => roof.mainOut(y));
  }
  for (const px of [0.85, 10.72]) {
    addPvPanel(`sw-lower-${px}`, px, 6.00 - pvRun, px + pvW, 6.00, (_, y) => roof.mainOut(y));
  }
  // 2) Połać garażowa SE (133,5°): 4 moduły nad oknem dachowym strychu (2,0 kWp)
  for (let i = 0; i < 4; i++) {
    const py = 12.22 + i * pvStep;
    addPvPanel(`se-gar-${i}`, 11.48 - pvRun, py, 11.48, py + pvW, (x) => roof.garageOut(x));
  }
  // 3) Połać wykusza salonu SE (133,5°): 3 moduły (1,5 kWp)
  for (let i = 0; i < 3; i++) {
    const py = 0.28 + i * pvStep;
    addPvPanel(`se-sal-${i}`, 7.44 - pvRun, py, 7.44, py + pvW, (x) => roof.salonOut(x));
  }

  // =========================================================================
  // 5. ŚCIANY WEWNĘTRZNE PARTERU (spójne styki, brak luk, zG .. zGC)
  // =========================================================================
  const groundTop = () => zGC;
  const gWall = (cfg) => buildWall({ ...cfg, zBot: zG, topFn: groundTop, material: M.intWall, parent: interiorGroup, kind: 'partition' });

  // Ściana nośna oddzielająca garaż od części mieszkalnej (30 cm): y = 10.28..10.58, x = 8.44..14.98
  gWall({
    name: 'p-garaz-polnoc', axis: 'x', s0: 8.44, s1: 14.98, c0: 10.28, c1: 10.58, room: 'garaz',
    openings: [{ s0: 13.00, s1: 13.90, z0: zG, z1: zG + 2.05, kind: 'door-frame', walkable: true }], // drzwi kotłownia -> garaż
  });
  // Ściana zachodnia garażu wewnątrz budynku (wiatrołap/łazienka -> garaż): x = 8.02..8.44, y = 10.28..11.82
  gWall({
    name: 'p-wiatrolap-garaz', axis: 'y', s0: 10.28, s1: 11.82, c0: 8.02, c1: 8.44, room: 'wiatrolap',
    openings: [{ s0: 10.70, s1: 11.60, z0: zG, z1: zG + 2.05, kind: 'door-frame', walkable: true }], // drzwi wiatrołap -> garaż
  });
  // Ściana północna wiatrołapu i łazienki (14 cm): y = 8.94..9.08, x = 6.32..12.38
  gWall({
    name: 'p-hol-poludnie', axis: 'x', s0: 6.32, s1: 12.38, c0: 8.94, c1: 9.08, room: 'hol',
    openings: [
      { s0: 7.08, s1: 8.00, z0: zG, z1: zG + 2.05, kind: 'door-frame', walkable: true }, // drzwi wiatrołap -> hol
      { s0: 9.95, s1: 10.75, z0: zG, z1: zG + 2.05, kind: 'door-frame', walkable: true }, // drzwi hol -> łazienka
    ],
  });
  // Ściana zachodnia łazienki (łącząca y=9.08 ze ścianą garażu y=10.58): x = 8.30..8.44, y = 9.08..10.28
  gWall({ name: 'p-lazienka-zachod', axis: 'y', s0: 9.08, s1: 10.28, c0: 8.30, c1: 8.44, room: 'lazienka' });
  // Ściana wschodnia łazienki (oddziela łazienkę od wnęki ze zlewem kotłowni): x = 11.66..11.80, y = 9.08..10.28
  gWall({ name: 'p-lazienka-wschod', axis: 'y', s0: 9.08, s1: 10.28, c0: 11.66, c1: 11.80, room: 'lazienka' });
  // Ściana zachodnia kotłowni (14 cm): x = 12.24..12.38, y = 7.08..9.08 (od y=9.08..10.28 otwarte na wnękę ze zlewem)
  gWall({
    name: 'p-kotlownia-zachod', axis: 'y', s0: 7.08, s1: 9.08, c0: 12.24, c1: 12.38, room: 'kotlownia',
    openings: [{ s0: 7.80, s1: 8.65, z0: zG, z1: zG + 2.05, kind: 'door-frame', walkable: true }], // drzwi hol -> kotłownia
  });
  // Ściana północna kotłowni / południowa gabinetu (14 cm): y = 6.94..7.08, x = 10.40..14.98
  gWall({
    name: 'p-gabinet-poludnie', axis: 'x', s0: 10.40, s1: 14.98, c0: 6.94, c1: 7.08, room: 'gabinet',
    openings: [{ s0: 10.80, s1: 11.65, z0: zG, z1: zG + 2.05, kind: 'door-frame', walkable: true }], // drzwi hol -> gabinet
  });
  // Ściana nośna między salonem a gabinetem (25 cm, licuje z wykuszem x=10.40): x = 10.40..10.65, y = 3.66..6.94
  gWall({ name: 'p-salon-gabinet', axis: 'y', s0: 3.66, s1: 6.94, c0: 10.40, c1: 10.65, room: 'gabinet' });
  // Ściana nośna za telewizorem i schodami (25 cm): y = 6.35..6.60, x = 6.00..10.40
  gWall({ name: 'p-salon-schody', axis: 'x', s0: 6.00, s1: 10.40, c0: 6.35, c1: 6.60, room: 'salon' });
  // Spiżarnia — ściany zachodnia, północna i wschodnia (14 cm, domknięte do ściany frontowej y=11.82)
  gWall({ name: 'p-spizarnia-wschod', axis: 'y', s0: 8.94, s1: 11.82, c0: 6.32, c1: 6.46, room: 'spizarnia' });
  gWall({ name: 'p-spizarnia-polnoc', axis: 'x', s0: 4.68, s1: 6.32, c0: 8.94, c1: 9.08, room: 'spizarnia' });
  gWall({
    name: 'p-spizarnia-zachod', axis: 'y', s0: 9.08, s1: 11.82, c0: 4.68, c1: 4.82, room: 'spizarnia',
    openings: [{ s0: 9.85, s1: 10.65, z0: zG, z1: zG + 2.05, kind: 'door-frame', walkable: true }], // drzwi kuchnia -> spiżarnia
  });

  // =========================================================================
  // 6. STROP NAD PARTEREM (z = zGC..zA = 2.82..3.11) + PUSTKA + SCHODY
  // =========================================================================
  // Strop dzieli się dokładnie wokół pustki nad salonem (x=4.92..10.40, y=0.42..3.66)
  // i otworu schodowego (x=6.00..10.00, y=6.60..7.60):
  const slabs = [
    ['west', 0.42, 4.92, 3.66, 11.82, M.woodFloor],           // Pokój A + Pokój B
    ['antresola', 4.92, 10.40, 3.66, 6.60, M.woodFloor],      // Antresola nad salonem
    ['east-north', 10.40, 14.98, 3.66, 9.66, M.woodFloor],    // Garderoba + Pokój C + Korytarz
    ['east-korytarz', 10.40, 11.30, 9.66, 11.82, M.woodFloor],// Korytarz boczny przy pralni
    ['pralnia', 11.30, 14.98, 9.66, 11.82, M.tileFloor],      // Pralnia (płytki — rozłączne!)
    ['west-stair', 4.92, 6.00, 6.60, 7.60, M.woodFloor],      // Korytarz zachód od schodów
    ['east-stair', 10.00, 10.40, 6.60, 7.60, M.woodFloor],    // Spocznik wschód od schodów
    ['korytarz-mid', 4.92, 10.40, 7.60, 9.08, M.woodFloor],   // Korytarz główny
    ['lazienka-g', 4.92, 9.32, 9.08, 11.82, M.tileFloor],     // Łazienka poddasza (płytki — rozłączne!)
    ['korytarz-s', 9.32, 10.40, 9.08, 11.82, M.woodFloor],    // Korytarz boczny przy łazience
    ['strych', 8.44, 14.98, 11.82, 17.08, M.woodFloor],       // Strych ocieplony nad garażem
  ];
  for (const [id, x0, x1, y0, y1, fMat] of slabs) {
    openTopBoxCat(`slab-${id}`, x0, y0, x1, y1, zGC, zA, M.ceiling, interiorGroup, { kind: 'slab', solid: id !== 'east-stair' });
    flatPlate(`attic-floor-${id}`, x0, y0, x1, y1, zA, fMat, interiorGroup, { room: 'poddasze' });
    addFloorZone(`attic-${id}`, x0, y0, x1, y1, zA);
  }

  // Schody proste (16 stopni, x = 6.00 -> 10.00, y = 6.60..7.60, zG -> zA)
  const steps = 16;
  const stairX0 = 6.00;
  const stairLen = 4.00;
  const stairY0 = 6.60;
  const stairY1 = 7.60;
  const rise = (zA - zG) / steps;
  const tread = stairLen / steps;
  for (let i = 0; i < steps; i++) {
    const sx0 = stairX0 + i * tread;
    const sx1 = sx0 + tread;
    const topZ = zG + (i + 1) * rise;
    boxCat(`stair-step-${i}`, sx0, stairY0, sx1, stairY1, Math.max(zG, topZ - 0.22), topZ, M.oak, interiorGroup, { kind: 'stairs', room: 'schody' });
  }
  navigation.ramps.push({
    id: '191-stair',
    start: toWorld(stairX0 + 0.05, (stairY0 + stairY1) / 2),
    end: toWorld(stairX0 + stairLen, (stairY0 + stairY1) / 2),
    width: stairY1 - stairY0 - 0.08,
    z0: zG,
    z1: zA,
  });

  // Balustrady szklane na poddaszu (przy pustce nad salonem i wzdłuż klatki schodowej)
  const addRailing = (name, axis, s0, s1, c, z0, z1) => {
    const rMesh = wallPrism(`rail-${name}`, axis, s0, s1, c - 0.015, c + 0.015, z0, z0, z1, z1, M.railGlass, interiorGroup, { kind: 'railing' });
    if (rMesh) { rMesh.castShadow = false; rMesh.renderOrder = 2; }
    wallPrism(`rail-top-${name}`, axis, s0, s1, c - 0.025, c + 0.025, z1, z1, z1 + 0.04, z1 + 0.04, M.oak, interiorGroup, { kind: 'railing' });
    const [ox0, oy0, ox1, oy1] = axis === 'x' ? [s0, c - 0.04, s1, c + 0.04] : [c - 0.04, s0, c + 0.04, s1];
    addObstacle(`rail-${name}`, ox0, oy0, ox1, oy1, z0, z1 + 0.04);
  };
  addRailing('antresola-pustka', 'x', 4.96, 10.40, 3.68, zA, zA + 1.05);
  addRailing('schody-polnoc', 'x', 6.00, 10.00, 6.58, zA, zA + 1.05);
  addRailing('schody-zachod', 'y', 6.58, 7.60, 5.98, zA, zA + 1.05);
  // Pochyła balustrada wzdłuż południowego boku schodów
  const sRail = wallPrism('rail-schody-poludnie', 'x', stairX0, stairX0 + stairLen, stairY1 - 0.015, stairY1 + 0.015, zG + rise, zA, zG + rise + 1.05, zA + 1.05, M.railGlass, interiorGroup, { kind: 'railing' });
  if (sRail) { sRail.castShadow = false; sRail.renderOrder = 2; }

  // =========================================================================
  // 7. ŚCIANY WEWNĘTRZNE PODDASZA (docięte dokładnie do innerRoofZ(x, y))
  // =========================================================================
  const atticTop = (x, y) => innerRoofZ(x, y) + 0.02;
  const aWall = (cfg) => buildWall({
    ...cfg,
    zBot: zA,
    topFn: (s, c) => (cfg.axis === 'x' ? atticTop(s, c) : atticTop(c, s)),
    breakCoords: cfg.axis === 'x' ? roof.breakPointsX((cfg.c0 + cfg.c1) / 2) : roof.breakPointsY((cfg.c0 + cfg.c1) / 2),
    material: M.intWall,
    parent: interiorGroup,
    kind: 'partition',
  });

  // Ściana pionowa lewych pokoi (licuje ze ścianą wykusza x=4.92): x = 4.82..4.96, y = 3.66..11.82
  aWall({
    name: 'a-lewe-pokoje', axis: 'y', s0: 3.66, s1: 11.82, c0: 4.82, c1: 4.96, room: 'pokoj-a',
    openings: [
      { s0: 6.45, s1: 7.35, z0: zA, z1: zA + 2.05, kind: 'door-frame', walkable: true }, // pokój lewy górny
      { s0: 7.95, s1: 8.85, z0: zA, z1: zA + 2.05, kind: 'door-frame', walkable: true }, // pokój lewy dolny
    ],
  });
  // Ściana dzieląca 2 lewe pokoje dokładnie w kalenicy (y = 7.60..7.74, x = 0.42..4.82)
  aWall({ name: 'a-lewe-podzial', axis: 'x', s0: 0.42, s1: 4.82, c0: 7.60, c1: 7.74, room: 'pokoj-a' });
  // Łazienka poddasza — ściana północna (y = 8.94..9.08, x = 4.96..9.46) i wschodnia (x = 9.32..9.46, y = 9.08..11.82)
  aWall({
    name: 'a-lazienka-polnoc', axis: 'x', s0: 4.96, s1: 9.46, c0: 8.94, c1: 9.08, room: 'lazienka-poddasze',
    openings: [{ s0: 7.10, s1: 7.95, z0: zA, z1: zA + 2.05, kind: 'door-frame', walkable: true }],
  });
  aWall({ name: 'a-lazienka-wschod', axis: 'y', s0: 9.08, s1: 11.82, c0: 9.32, c1: 9.46, room: 'lazienka-poddasze' });
  // Ściana pionowa prawych pomieszczeń (garderoba / pokój prawy / pralnia): x = 11.16..11.30, y = 3.66..11.82
  aWall({
    name: 'a-prawe-pokoje', axis: 'y', s0: 3.66, s1: 11.82, c0: 11.16, c1: 11.30, room: 'pokoj-c',
    openings: [
      { s0: 6.30, s1: 7.20, z0: zA, z1: zA + 2.05, kind: 'door-frame', walkable: true }, // pokój prawy
      { s0: 10.45, s1: 11.30, z0: zA, z1: zA + 2.05, kind: 'door-frame', walkable: true }, // pralnia
    ],
  });
  // Ściana garderoba / pokój prawy: y = 5.52..5.66, x = 11.30..14.98
  aWall({
    name: 'a-garderoba-poludnie', axis: 'x', s0: 11.30, s1: 14.98, c0: 5.52, c1: 5.66, room: 'garderoba',
    openings: [{ s0: 11.65, s1: 12.45, z0: zA, z1: zA + 2.05, kind: 'door-frame', walkable: true }],
  });
  // Ściana pokój prawy / pralnia: y = 9.52..9.66, x = 11.30..14.98
  aWall({ name: 'a-pralnia-polnoc', axis: 'x', s0: 11.30, s1: 14.98, c0: 9.52, c1: 9.66, room: 'pralnia' });
  // Ściana oddzielająca strych ocieplony nad garażem (24 cm): y = 11.82..12.06, x = 8.44..14.98
  aWall({
    name: 'a-strych-polnoc', axis: 'x', s0: 8.44, s1: 14.98, c0: 11.82, c1: 12.06, room: 'strych',
    openings: [{ s0: 9.90, s1: 10.80, z0: zA, z1: zA + 2.05, kind: 'door-frame', walkable: true }], // drzwi na strych
  });

  // =========================================================================
  // 8. BOGATE WYPOSAŻENIE PARTERU I PODDASZA WG RZUTU KATALOGOWEGO (bez ludzi)
  // =========================================================================
  const addCyl = (name, x, y, z0, z1, rBot, rTop, material, room, segs = 14) => {
    const h = Math.max(0.01, z1 - z0);
    const geom = new THREE.CylinderGeometry(rTop, rBot, h, segs);
    const mesh = addMesh(geom, material, interiorGroup, 'felicje-191-' + name, { kind: 'furniture', ...(room ? { room } : {}) });
    const w = toWorld(x, y);
    mesh.position.set(w[0], w[1], (z0 + z1) / 2);
    mesh.rotation.x = Math.PI / 2;
    return mesh;
  };
  const addSphere = (name, x, y, z, r, material, room, scale = [1, 1, 1], segs = 12) => {
    const mesh = addMesh(new THREE.SphereGeometry(r, segs, 10), material, interiorGroup, 'felicje-191-' + name, { kind: 'furniture', ...(room ? { room } : {}) });
    const w = toWorld(x, y);
    mesh.position.set(w[0], w[1], z);
    mesh.scale.set(...scale);
    return mesh;
  };
  const addGlobeLamp = (id, x, y, zTop, zCenter, r, room) => {
    addCyl(`gc-${id}`, x, y, zCenter + r, zTop, 0.01, 0.01, M.brass, room, 8).castShadow = false;
    addCyl(`gcap-${id}`, x, y, zCenter + r - 0.02, zCenter + r + 0.07, 0.035, 0.025, M.brass, room, 10).castShadow = false;
    addSphere(`gbulb-${id}`, x, y, zCenter, 0.048, M.lampGlow, room, [1, 1, 1.2], 8).castShadow = false;
    const g = addSphere(`gglass-${id}`, x, y, zCenter, r, M.globeGlass, room, [1, 1, 1], 14);
    g.castShadow = false; g.renderOrder = 3;
  };
  // Zaokrąglona roślina doniczkowa (stożkowa donica ceramiczna + smukły pień + wielokulkowa korona oliwki/fikusa)
  const addPlant = (id, x, y, zBase, room, h = 1.35) => {
    addCyl(`pot-${id}`, x, y, zBase, zBase + 0.38, 0.14, 0.19, isAdapt ? M.linen : M.terracotta, room, 16);
    addCyl(`stem-${id}`, x, y, zBase + 0.36, zBase + h * 0.68, 0.024, 0.016, M.oak, room, 8);
    for (const [oi, dx, dy, dz, r] of [
      [0, 0, 0, h * 0.80, 0.22],
      [1, 0.13, 0.08, h * 0.72, 0.16],
      [2, -0.12, 0.09, h * 0.74, 0.17],
      [3, 0.06, -0.12, h * 0.70, 0.15],
      [4, -0.05, -0.06, h * 0.90, 0.16],
    ]) {
      addSphere(`leaf-${id}-${oi}`, x + dx, y + dy, zBase + dz, r, M.plantLeaf, room, [1, 1, 0.85], 10);
    }
  };
  // Zaokrąglone krzesło bouclé z cylindrycznymi nogami i półokrągłym oparciem (styl 4. wizualizacji)
  const addBoucleChair = (id, x, y, zBase, facingAngle, seatH, room, withBlueThrow = false) => {
    const r = 0.23;
    addCyl(`ch-seat-${id}`, x, y, zBase + seatH - 0.07, zBase + seatH, r, r, M.boucle, room, 16);
    for (const [li, lx, ly] of [[0, -0.15, -0.15], [1, 0.15, -0.15], [2, -0.15, 0.15], [3, 0.15, 0.15]]) {
      addCyl(`ch-leg-${id}-${li}`, x + lx, y + ly, zBase, zBase + seatH - 0.07, 0.016, 0.02, seatH > 0.55 ? M.oak : M.frame, room, 8);
    }
    // Półokrągłe miękkie oparcie z 5 nakładających się segmentów po łuku
    for (let k = -2; k <= 2; k++) {
      const a = facingAngle + Math.PI + k * 0.44;
      const bx = x + Math.cos(a) * (r - 0.02);
      const by = y + Math.sin(a) * (r - 0.02);
      addCyl(`ch-back-${id}-${k}`, bx, by, zBase + seatH + 0.06, zBase + seatH + 0.34, 0.065, 0.065, M.boucle, room, 10);
    }
    if (withBlueThrow) {
      const a = facingAngle + Math.PI;
      boxCat(`ch-throw-${id}`, x + Math.cos(a) * 0.22 - 0.14, y + Math.sin(a) * 0.22 - 0.05, x + Math.cos(a) * 0.22 + 0.14, y + Math.sin(a) * 0.22 + 0.05, zBase + seatH - 0.18, zBase + seatH + 0.36, M.accentBlue, interiorGroup, { room });
    }
  };
  const addPendant = (id, x, y, zTop, zLamp, w, d, room) => {
    addCyl(`cord-${id}`, x, y, zLamp, zTop, 0.012, 0.012, M.frame, room, 8).castShadow = false;
    addCyl(`shade-${id}`, x, y, zLamp - 0.08, zLamp + 0.05, Math.max(w, d) / 2, Math.max(w, d) / 2 * 0.72, M.frame, room, 16).castShadow = false;
    addSphere(`glow-${id}`, x, y, zLamp - 0.07, Math.min(w, d) * 0.28, M.lampGlow, room, [1, 1, 0.6], 10).castShadow = false;
  };

  // PARTER — Garaż (bez blokowych aut — wstawiany realny model Tesla Model 3 GLB; regał przy ścianie wschodniej, przejście z wiatrołapu całkowicie wolne!)
  boxCat('garaz-warsztat', 10.60, 10.62, 12.50, 11.20, zG, zG + 0.88, M.oak, interiorGroup, { room: 'garaz', solid: true });
  boxCat('garaz-tablica', 10.70, 10.60, 12.40, 10.64, zG + 1.05, zG + 1.75, M.charcoal, interiorGroup, { room: 'garaz' });
  boxCat('garaz-regal', 14.48, 11.20, 14.96, 12.95, zG, zG + 1.95, M.charcoal, interiorGroup, { room: 'garaz', solid: true });
  boxCat('garaz-wallbox', 14.78, 13.60, 14.96, 13.95, zG + 1.15, zG + 1.58, M.frame, interiorGroup, { room: 'garaz' });
  boxCat('garaz-wallbox-led', 14.76, 13.72, 14.79, 13.84, zG + 1.35, zG + 1.48, M.lampGlow, interiorGroup, { room: 'garaz', castShadow: false });

  // PARTER — Wiatrołap (szafa w zabudowie z podziałem drzwi + siedzisko + lustro)
  boxCat('wiatrolap-szafa', 6.46, 9.20, 7.04, 11.70, zG, zG + 2.45, M.oak, interiorGroup, { room: 'wiatrolap', solid: true });
  for (const sy of [9.82, 10.45, 11.08]) boxCat(`wiatrolap-seam-${sy}`, 7.03, sy, 7.06, sy + 0.015, zG + 0.05, zG + 2.40, M.charcoal, interiorGroup, { room: 'wiatrolap' });
  boxCat('wiatrolap-lustro', 7.98, 9.45, 8.02, 10.25, zG + 0.65, zG + 2.05, M.mirror, interiorGroup, { room: 'wiatrolap' });
  addPendant('wiatrolap', 7.50, 10.40, zGC, zGC - 0.14, 0.28, 0.28, 'wiatrolap');

  // PARTER — Spiżarnia (regały z półkami i zapasami)
  boxCat('spizarnia-regal-e', 5.88, 9.15, 6.30, 11.75, zG, zG + 2.10, M.oak, interiorGroup, { room: 'spizarnia', solid: true });
  boxCat('spizarnia-regal-n', 4.85, 9.10, 5.85, 9.55, zG, zG + 2.10, M.oak, interiorGroup, { room: 'spizarnia', solid: true });

  // PARTER — Kuchnia (rozłączne bryły; w wariancie adaptacji: marmurowa wyspa waterfall, błękitne zellige, tynkowany okap, 3 szklane kule i zaokrąglone hokery bouclé!)
  const cabMat = isAdapt ? M.creamCab : M.oak;
  const counterMat = isAdapt ? M.marble : M.linen;
  boxCat('kuchnia-slupek-piekarnik', 0.43, 7.60, 1.05, 8.36, zG, zG + 2.45, isAdapt ? M.oak : M.charcoal, interiorGroup, { room: 'kuchnia', solid: true });
  boxCat('kuchnia-piekarnik-front', 1.055, 7.72, 1.085, 8.24, zG + 0.85, zG + 1.42, M.screen, interiorGroup, { room: 'kuchnia' });
  boxCat('kuchnia-ciag-w', 0.43, 8.37, 1.05, 11.81, zG, zG + 0.90, cabMat, interiorGroup, { room: 'kuchnia', solid: true });
  boxCat('kuchnia-blat-w', 0.43, 8.37, 1.08, 11.81, zG + 0.902, zG + 0.94, counterMat, interiorGroup, { room: 'kuchnia' });
  boxCat('kuchnia-ciag-s', 1.06, 11.20, 3.90, 11.81, zG, zG + 0.90, cabMat, interiorGroup, { room: 'kuchnia', solid: true });
  boxCat('kuchnia-blat-s', 1.085, 11.18, 3.90, 11.81, zG + 0.902, zG + 0.94, counterMat, interiorGroup, { room: 'kuchnia' });
  boxCat('kuchnia-lodowka', 3.91, 11.15, 4.64, 11.81, zG, zG + 2.40, isAdapt ? M.oak : M.appliance, interiorGroup, { room: 'kuchnia', solid: true });
  boxCat('kuchnia-zlew', 1.50, 11.28, 2.30, 11.74, zG + 0.942, zG + 0.97, isAdapt ? M.appliance : M.steel, interiorGroup, { room: 'kuchnia' });
  // Zaokrąglona bateria łukowa (mosiężna w adaptacji, chrom w katalogu)
  addCyl('kuchnia-bateria-slup', 1.90, 11.75, zG + 0.96, zG + 1.26, 0.018, 0.016, isAdapt ? M.brass : M.chrome, 'kuchnia', 10);
  addCyl('kuchnia-bateria-wylewka', 1.90, 11.64, zG + 1.24, zG + 1.28, 0.015, 0.015, isAdapt ? M.brass : M.chrome, 'kuchnia', 10);
  boxCat('kuchnia-ekspres', 0.55, 8.85, 0.92, 9.22, zG + 0.942, zG + 1.32, M.charcoal, interiorGroup, { room: 'kuchnia' });
  if (isAdapt) {
    // KROK 2: Błękitne płytki zellige na ścianie kuchennej + tynkowany okap z dębową belką + podświetlane półki + marmurowa wyspa waterfall
    boxCat('kuchnia-backsplash-w', 0.425, 8.37, 0.445, 9.70, zG + 0.94, zG + 2.55, M.zelligeBlue, interiorGroup, { room: 'kuchnia' });
    // Tynkowany okap trapezowy na ścianie zachodniej z dębową belką dolną + żeliwny garnek
    boxCat('kuchnia-okap-belka', 0.44, 8.55, 0.96, 9.55, zG + 1.68, zG + 1.80, M.oak, interiorGroup, { room: 'kuchnia' });
    boxCat('kuchnia-okap-tynk', 0.44, 8.62, 0.88, 9.48, zG + 1.80, zGC, M.creamCab, interiorGroup, { room: 'kuchnia' });
    addCyl('kuchnia-garnek', 0.78, 9.05, zG + 0.94, zG + 1.12, 0.13, 0.14, M.accentBlue, 'kuchnia', 16);
    // Dwie podświetlane dębowe półki przy oknie + okrągłe doniczki z ziołami
    for (const [pi, pz] of [[0, zG + 1.48], [1, zG + 1.95]]) {
      boxCat(`kuchnia-polka-${pi}`, 3.25, 11.55, 3.88, 11.81, pz, pz + 0.045, M.oak, interiorGroup, { room: 'kuchnia' });
      boxCat(`kuchnia-polka-led-${pi}`, 3.28, 11.62, 3.85, 11.76, pz - 0.015, pz, M.lampGlow, interiorGroup, { room: 'kuchnia', castShadow: false });
      addCyl(`kuchnia-herb-pot-${pi}`, 3.55, 11.66, pz + 0.045, pz + 0.18, 0.06, 0.08, M.linen, 'kuchnia', 12);
      addSphere(`kuchnia-herb-leaf-${pi}`, 3.55, 11.66, pz + 0.24, 0.11, M.plantLeaf, 'kuchnia', [1.1, 1.1, 0.8], 10);
    }
    // Wyspa marmurowa typu WATERFALL (żyłkowany marmur Calacatta na blacie i obu bokach!)
    boxCat('kuchnia-wyspa', 2.40, 7.80, 3.45, 10.30, zG, zG + 0.90, M.creamCab, interiorGroup, { room: 'kuchnia', solid: true });
    boxCat('kuchnia-wyspa-blat', 2.34, 7.74, 3.56, 10.36, zG + 0.902, zG + 0.96, M.marble, interiorGroup, { room: 'kuchnia' });
    boxCat('kuchnia-wyspa-wf-n', 2.34, 7.74, 3.56, 7.82, zG, zG + 0.902, M.marble, interiorGroup, { room: 'kuchnia' });
    boxCat('kuchnia-wyspa-wf-s', 2.34, 10.28, 3.56, 10.36, zG, zG + 0.902, M.marble, interiorGroup, { room: 'kuchnia' });
    // Misa z zielonymi jabłkami + ceramiczny wazon z gałązkami na wyspie + 3 szklane kule na mosiądzu
    addCyl('wyspa-misa', 2.95, 8.25, zG + 0.96, zG + 1.07, 0.10, 0.19, M.oak, 'kuchnia', 18);
    for (const [ai, ax, ay] of [[0, 2.90, 8.22], [1, 3.00, 8.26], [2, 2.94, 8.31], [3, 2.95, 8.19]]) {
      addSphere(`apple-${ai}`, ax, ay, zG + 1.08, 0.045, M.appleGreen, 'kuchnia', [1, 1, 0.9], 10);
    }
    addCyl('wyspa-wazon', 2.92, 9.75, zG + 0.96, zG + 1.24, 0.08, 0.11, M.linen, 'kuchnia', 16);
    addSphere('wyspa-kwiat-1', 2.92, 9.75, zG + 1.38, 0.16, M.plantLeaf, 'kuchnia', [1.2, 1.2, 0.9], 10);
    for (const [gi, gy] of [[0, 8.20], [1, 9.05], [2, 9.90]]) addGlobeLamp(`kuch-${gi}`, 2.95, gy, zGC, zG + 2.08, 0.16, 'kuchnia');
    // 3 zaokrąglone hokery bouclé (jeden z przerzuconym niebieskim kocem jak na 3. zdjęciu!)
    addBoucleChair('hoker-0', 3.74, 8.20, zG, Math.PI, 0.68, 'kuchnia', false);
    addBoucleChair('hoker-1', 3.74, 9.05, zG, Math.PI, 0.68, 'kuchnia', true);
    addBoucleChair('hoker-2', 3.74, 9.90, zG, Math.PI, 0.68, 'kuchnia', false);
  } else {
    boxCat('kuchnia-szafki-gorne', 0.43, 8.38, 0.80, 9.65, zG + 1.52, zG + 2.45, M.linen, interiorGroup, { room: 'kuchnia' });
    boxCat('kuchnia-wyspa', 2.40, 7.80, 3.45, 10.30, zG, zG + 0.90, M.oak, interiorGroup, { room: 'kuchnia', solid: true });
    boxCat('kuchnia-wyspa-blat', 2.36, 7.76, 3.55, 10.34, zG + 0.902, zG + 0.95, M.linen, interiorGroup, { room: 'kuchnia' });
    boxCat('kuchnia-plyta', 2.55, 8.75, 3.30, 9.48, zG + 0.952, zG + 0.97, M.screen, interiorGroup, { room: 'kuchnia' });
    boxCat('kuchnia-okap-komin', 2.75, 8.95, 3.10, 9.28, zG + 2.15, zGC, M.steel, interiorGroup, { room: 'kuchnia' });
    boxCat('kuchnia-okap', 2.52, 8.72, 3.32, 9.52, zG + 2.02, zG + 2.15, M.steel, interiorGroup, { room: 'kuchnia' });
    for (const hy of [8.10, 8.95, 9.80]) {
      addBoucleChair(`hoker-${hy}`, 3.74, hy, zG, Math.PI, 0.68, 'kuchnia', false);
    }
    addPendant('kuchnia-1', 2.95, 8.20, zGC, zG + 2.18, 0.22, 0.22, 'kuchnia');
    addPendant('kuchnia-2', 2.95, 9.95, zGC, zG + 2.18, 0.22, 0.22, 'kuchnia');
  }

  // PARTER — Jadalnia i Salon (KROK 3 & 4: dębowy stół X, zaokrąglone krzesła bouclé, faliste lampy, pufa, hortensje i świece!)
  boxCat('jadalnia-stol', 1.60, 4.60, 4.40, 5.70, zG + 0.72, zG + 0.79, M.oak, interiorGroup, { room: 'salon', solid: true });
  if (isAdapt) {
    // Rzeźbiarska podstawa stołu w kształcie litery X + dywan jutowy + 6 zaokrąglonych krzeseł bouclé + 2 faliste lampy
    flatPlate('jadalnia-dywan', 1.10, 3.85, 4.90, 6.45, zG + 0.015, M.bamboo, interiorGroup, { room: 'salon', kind: 'furniture' });
    wallPrism('stol-x-1', 'x', 2.15, 3.85, 4.98, 5.14, zG, zG + 0.72, zG + 0.14, zG + 0.72, M.oak, interiorGroup, { kind: 'furniture', room: 'salon' });
    wallPrism('stol-x-2', 'x', 2.15, 3.85, 5.16, 5.32, zG + 0.72, zG, zG + 0.72, zG + 0.14, M.oak, interiorGroup, { kind: 'furniture', room: 'salon' });
    for (let i = 0; i < 3; i++) {
      const cx = 2.05 + i * 0.95;
      addBoucleChair(`jad-n-${i}`, cx, 4.28, zG, Math.PI / 2, 0.46, 'salon');
      addBoucleChair(`jad-s-${i}`, cx, 6.02, zG, -Math.PI / 2, 0.46, 'salon');
    }
    // Wazon na stole jadalnianym + 2 rzeźbiarskie faliste lampy wiszące (jak na 4. zdjęciu)
    addCyl('stol-wazon', 3.00, 5.15, zG + 0.79, zG + 1.06, 0.09, 0.12, M.linen, 'salon', 16);
    addSphere('stol-kwiat', 3.00, 5.15, zG + 1.18, 0.18, M.plantLeaf, 'salon', [1.2, 1.2, 0.85], 10);
    for (const [wi, wx] of [[0, 2.35], [1, 3.65]]) {
      addCyl(`wave-cord-${wi}`, wx, 5.15, zG + 1.98, zGC, 0.01, 0.01, M.frame, 'salon', 8).castShadow = false;
      const wave = addSphere(`wave-shade-${wi}`, wx, 5.15, zG + 1.95, 0.42, M.oak, 'salon', [1.35, 0.72, 0.16], 18);
      wave.castShadow = false;
      addSphere(`wave-glow-${wi}`, wx, 5.15, zG + 1.89, 0.24, M.lampGlow, 'salon', [1.2, 0.65, 0.12], 12).castShadow = false;
    }
  } else {
    for (const [lx, ly] of [[1.75, 4.72], [4.15, 4.72], [1.75, 5.50], [4.15, 5.50]]) {
      addCyl(`stol-noga-${lx}-${ly}`, lx + 0.04, ly + 0.04, zG, zG + 0.72, 0.035, 0.045, M.charcoal, 'salon', 10);
    }
    for (let i = 0; i < 4; i++) {
      const cx = 1.95 + i * 0.70;
      addBoucleChair(`jad-n-${i}`, cx, 4.28, zG, Math.PI / 2, 0.46, 'salon');
      addBoucleChair(`jad-s-${i}`, cx, 6.02, zG, -Math.PI / 2, 0.46, 'salon');
    }
    addPendant('jadalnia-lampa', 3.00, 5.15, zGC, zG + 2.02, 1.80, 0.14, 'salon');
  }

  // Narożnik w wykuszu salonu (siedziska, oparcia, podłokietniki, kolorowe poduszki)
  boxCat('salon-naroznik-n', 6.80, 0.75, 10.20, 1.75, zG, zG + 0.45, M.fabric, interiorGroup, { room: 'salon', solid: true });
  boxCat('salon-naroznik-n-back', 6.80, 0.75, 10.20, 0.98, zG + 0.45, zG + 0.86, M.fabric, interiorGroup, { room: 'salon' });
  boxCat('salon-naroznik-e', 9.20, 1.75, 10.20, 3.55, zG, zG + 0.45, M.fabric, interiorGroup, { room: 'salon', solid: true });
  boxCat('salon-naroznik-e-back', 9.97, 1.75, 10.20, 3.55, zG + 0.45, zG + 0.86, M.fabric, interiorGroup, { room: 'salon' });
  boxCat('salon-poduszka-1', 7.20, 1.00, 7.65, 1.18, zG + 0.45, zG + 0.78, M.accentSage, interiorGroup, { room: 'salon' });
  boxCat('salon-poduszka-2', 8.55, 1.00, 9.00, 1.18, zG + 0.45, zG + 0.78, M.accentRust, interiorGroup, { room: 'salon' });
  boxCat('salon-poduszka-3', 9.75, 2.45, 9.95, 2.90, zG + 0.45, zG + 0.78, M.accentBlue, interiorGroup, { room: 'salon' });
  boxCat('salon-fotel', 6.50, 3.60, 7.35, 4.45, zG, zG + 0.44, M.accentSage, interiorGroup, { room: 'salon', solid: true });
  boxCat('salon-fotel-back', 6.50, 4.25, 7.35, 4.45, zG + 0.44, zG + 0.84, M.accentSage, interiorGroup, { room: 'salon' });
  boxCat('salon-stolik', 7.30, 2.35, 8.55, 3.25, zG + 0.36, zG + 0.42, M.oak, interiorGroup, { room: 'salon', solid: true });
  boxCat('salon-stolik-baza', 7.50, 2.50, 8.35, 3.10, zG, zG + 0.36, M.charcoal, interiorGroup, { room: 'salon' });
  boxCat('salon-stolik-ksiazki', 7.55, 2.65, 7.95, 2.95, zG + 0.42, zG + 0.48, M.accentBlue, interiorGroup, { room: 'salon' });
  flatPlate('salon-dywan', 6.40, 1.40, 9.80, 4.20, zG + 0.015, M.linen, interiorGroup, { room: 'salon', kind: 'furniture' });
  // Ściana RTV: w adaptacji gładka kremowa + lewitująca dębowa szafka RTV z ciepłym paskiem LED i okrągłą lampką stołową!
  if (!isAdapt) {
    for (let li = 0; li < 14; li++) {
      const lx = 6.50 + li * 0.22;
      boxCat(`salon-lamel-${li}`, lx, 6.31, lx + 0.05, 6.35, zG + 0.48, zGC - 0.02, M.oak, interiorGroup, { room: 'salon' });
    }
    boxCat('salon-rtv-baza', 6.72, 5.96, 9.33, 6.30, zG, zG + 0.12, M.charcoal, interiorGroup, { room: 'salon' });
  } else {
    // Lewitujący pasek LED pod szafką RTV + okrągła lampka stołowa z abażurem
    boxCat('salon-rtv-led', 6.65, 6.02, 9.40, 6.32, zG + 0.16, zG + 0.19, M.lampGlow, interiorGroup, { room: 'salon', castShadow: false });
    addCyl('rtv-lamp-base', 6.85, 6.12, zG + 0.48, zG + 0.72, 0.10, 0.07, M.linen, 'salon', 16);
    addCyl('rtv-lamp-shade', 6.85, 6.12, zG + 0.72, zG + 1.02, 0.18, 0.12, M.lampGlow, 'salon', 16).castShadow = false;
    // KROK 4: Biała stalowa belka czoła antresoli z nitami + okrągła pleciona pufa + hortensje i świece na stoliku kawowym
    boxCat('antresola-belka-stal', 4.92, 3.60, 10.40, 3.74, zGC - 0.02, zA + 0.04, M.intWall, interiorGroup, { room: 'antresola' });
    for (const bx of [5.80, 7.66, 9.50]) {
      addSphere(`antresola-nit-1-${bx}`, bx, 3.59, zGC + 0.08, 0.022, M.steel, 'antresola', [1, 1, 1], 8);
      addSphere(`antresola-nit-2-${bx}`, bx, 3.59, zGC + 0.20, 0.022, M.steel, 'antresola', [1, 1, 1], 8);
    }
    // Okrągła pleciona pufa przy stoliku kawowym
    addSphere('salon-pufa-pleciona', 6.30, 2.75, zG + 0.21, 0.36, M.bamboo, 'salon', [1, 1, 0.58], 18);
    // Wazon z niebieskimi hortensjami + okrągła drewniana taca z 3 świecami na stoliku kawowym
    addCyl('stolik-wazon', 7.95, 2.75, zG + 0.42, zG + 0.65, 0.09, 0.11, M.linen, 'salon', 16);
    for (const [hi, hx, hy, hz] of [[0, 7.95, 2.75, 0.76], [1, 7.84, 2.70, 0.72], [2, 8.05, 2.72, 0.73], [3, 7.93, 2.86, 0.72], [4, 7.97, 2.64, 0.71]]) {
      addSphere(`hortensja-${hi}`, hx, hy, zG + hz, 0.095, M.hydrangea, 'salon', [1.05, 1.05, 0.9], 10);
    }
    addCyl('stolik-taca', 8.32, 2.95, zG + 0.42, zG + 0.45, 0.15, 0.16, M.oak, 'salon', 16);
    for (const [ci, cx, cy, ch] of [[0, 8.28, 2.92, 0.14], [1, 8.37, 2.94, 0.10], [2, 8.31, 3.01, 0.08]]) {
      addCyl(`swieca-${ci}`, cx, cy, zG + 0.45, zG + 0.45 + ch, 0.028, 0.028, M.linen, 'salon', 10);
      addSphere(`plomien-${ci}`, cx, cy, zG + 0.47 + ch, 0.018, M.lampGlow, 'salon', [0.8, 0.8, 1.5], 8).castShadow = false;
    }
  }
  boxCat('salon-rtv', 6.60, 5.90, 9.45, 6.35, zG + (isAdapt ? 0.20 : 0.12), zG + 0.48, M.oak, interiorGroup, { room: 'salon', solid: true });
  for (const dx of [7.15, 8.02, 8.90]) boxCat(`salon-rtv-seam-${dx}`, dx, 5.89, dx + 0.015, 5.91, zG + (isAdapt ? 0.22 : 0.14), zG + 0.46, M.charcoal, interiorGroup, { room: 'salon' });
  boxCat('salon-tv', 7.15, 6.26, 8.95, 6.31, zG + 0.95, zG + 1.98, M.screen, interiorGroup, { room: 'salon' });
  // Lampa stojąca przy narożniku + obraz ścienny w salonie i holu + oczka LED w holu i kuchni
  boxCat('salon-lampa-baza', 9.95, 3.72, 10.22, 3.99, zG, zG + 0.05, M.charcoal, interiorGroup, { room: 'salon' });
  boxCat('salon-lampa-slup', 10.06, 3.83, 10.11, 3.88, zG + 0.05, zG + 1.62, M.charcoal, interiorGroup, { room: 'salon' });
  boxCat('salon-lampa-klosz', 9.92, 3.69, 10.25, 4.02, zG + 1.56, zG + 1.84, M.lampGlow, interiorGroup, { room: 'salon', castShadow: false });
  boxCat('obraz-salon-rama', 10.35, 3.95, 10.40, 5.05, zG + 1.25, zG + 2.05, M.charcoal, interiorGroup, { room: 'salon' });
  boxCat('obraz-salon-plotno', 10.33, 4.00, 10.36, 5.00, zG + 1.30, zG + 2.00, M.accentBlue, interiorGroup, { room: 'salon' });
  boxCat('obraz-hol-rama', 8.40, 8.89, 9.45, 8.94, zG + 1.25, zG + 1.95, M.charcoal, interiorGroup, { room: 'hol' });
  boxCat('obraz-hol-plotno', 8.45, 8.87, 9.40, 8.90, zG + 1.30, zG + 1.90, M.accentRust, interiorGroup, { room: 'hol' });
  for (const [sid, sx, sy] of [['h1', 7.5, 8.2], ['h2', 9.6, 8.2], ['h3', 11.4, 8.2], ['k1', 1.6, 8.6], ['k2', 1.6, 10.4]]) {
    boxCat(`spot-${sid}`, sx - 0.07, sy - 0.07, sx + 0.07, sy + 0.07, zGC - 0.02, zGC, M.lampGlow, interiorGroup, { room: 'hol', castShadow: false });
  }
  boxCat('kominek-obudowa', 9.82, 5.42, 10.40, 6.24, zG, zG + 2.65, isAdapt ? M.zelligeBlue : M.charcoal, interiorGroup, { room: 'salon' });
  boxCat('kominek-palenisko', 9.78, 5.56, 9.84, 6.10, zG + 0.48, zG + 1.02, M.screen, interiorGroup, { room: 'salon' });
  boxCat('kominek-zar', 9.80, 5.64, 9.85, 6.02, zG + 0.52, zG + 0.72, M.fireGlow, interiorGroup, { room: 'salon', castShadow: false });
  // Zasłony przy dużych przeszkleniach salonu i jadalni + żyrandol w pustce + rośliny doniczkowe
  boxCat('zaslona-salon-w', 5.00, 0.46, 5.38, 0.64, zG + 0.02, zG + 2.65, M.curtain, interiorGroup, { room: 'salon' });
  boxCat('zaslona-salon-e', 9.96, 0.46, 10.34, 0.64, zG + 0.02, zG + 2.65, M.curtain, interiorGroup, { room: 'salon' });
  boxCat('zaslona-jadalnia-n', 0.46, 3.72, 0.64, 4.10, zG + 0.02, zG + 2.65, M.curtain, interiorGroup, { room: 'salon' });
  boxCat('zaslona-jadalnia-s', 0.46, 7.25, 0.64, 7.58, zG + 0.02, zG + 2.65, M.curtain, interiorGroup, { room: 'salon' });
  if (!isAdapt) {
    addPendant('salon-pustka-1', 7.66, 2.20, roof.zSalonRidgeIn - 0.05, zA + 1.25, 0.55, 0.55, 'salon');
  } else {
    // KROK 1 (styl wizualizacji wnętrz): odsłonięte belki dębowe w wykuszu salonu, klaster 5 szklanych kul z mosiądzem,
    // bambusowe rolety rzymskie, koniakowy fotel z podnóżkiem, mosiężna lampa łukowa i 3 półki dębowe na ścianie salonu.
    for (const ry of [0.85, 1.80, 2.75, 3.55]) {
      wallPrism(`rafter-w-${ry}`, 'x', S.salonX0 + tE, roof.salonRidgeX, ry - 0.07, ry + 0.07,
        roof.salonIn(S.salonX0 + tE) - 0.22, roof.salonIn(roof.salonRidgeX) - 0.22,
        roof.salonIn(S.salonX0 + tE) - 0.01, roof.salonIn(roof.salonRidgeX) - 0.01,
        M.oak, interiorGroup, { kind: 'furniture', room: 'salon' });
      wallPrism(`rafter-e-${ry}`, 'x', roof.salonRidgeX, S.salonX1 - tE, ry - 0.07, ry + 0.07,
        roof.salonIn(roof.salonRidgeX) - 0.22, roof.salonIn(S.salonX1 - tE) - 0.22,
        roof.salonIn(roof.salonRidgeX) - 0.01, roof.salonIn(S.salonX1 - tE) - 0.01,
        M.oak, interiorGroup, { kind: 'furniture', room: 'salon' });
    }
    // Klaster 5 szklanych kul na mosiężnych zawiesiach w pustce nad salonem
    for (const [gi, gx, gy, gz, gr] of [
      [0, 7.66, 2.15, zA + 1.05, 0.22],
      [1, 7.20, 1.85, zA + 1.55, 0.20],
      [2, 8.10, 1.95, zA + 1.35, 0.21],
      [3, 7.45, 2.55, zA + 1.75, 0.19],
      [4, 7.95, 2.45, zA + 0.82, 0.18],
    ]) {
      boxCat(`globe-cord-${gi}`, gx - 0.012, gy - 0.012, gx + 0.012, gy + 0.012, gz + gr, roof.salonIn(gx) - 0.02, M.brass, interiorGroup, { room: 'salon', castShadow: false });
      boxCat(`globe-cap-${gi}`, gx - 0.045, gy - 0.045, gx + 0.045, gy + 0.045, gz + gr - 0.02, gz + gr + 0.07, M.brass, interiorGroup, { room: 'salon', castShadow: false });
      const w = toWorld(gx, gy);
      const bulb = addMesh(new THREE.SphereGeometry(0.055, 10, 8), M.lampGlow, interiorGroup, `felicje-191-globe-bulb-${gi}`, { kind: 'furniture', room: 'salon' });
      bulb.position.set(w[0], w[1], gz); bulb.castShadow = false;
      const globe = addMesh(new THREE.SphereGeometry(gr, 14, 10), M.globeGlass, interiorGroup, `felicje-191-globe-glass-${gi}`, { kind: 'furniture', room: 'salon' });
      globe.position.set(w[0], w[1], gz); globe.castShadow = false; globe.renderOrder = 3;
    }
    // Bambusowe rolety rzymskie nad oknami salonu, jadalni i kuchni
    boxCat('blind-salon-w', 4.93, 0.72, 5.02, 2.48, zG + 1.92, zG + 2.32, M.bamboo, interiorGroup, { room: 'salon' });
    boxCat('blind-dining-n', 0.90, 3.67, 3.66, 3.76, zG + 1.92, zG + 2.32, M.bamboo, interiorGroup, { room: 'salon' });
    boxCat('blind-dining-w', 0.43, 3.88, 0.52, 7.44, zG + 1.92, zG + 2.32, M.bamboo, interiorGroup, { room: 'salon' });
    boxCat('blind-kitchen-s', 0.44, 11.73, 3.30, 11.81, zG + 1.96, zG + 2.30, M.bamboo, interiorGroup, { room: 'kuchnia' });
    // Koniakowy fotel skórzany z podnóżkiem i mosiężna lampa łukowa przy kominku
    boxCat('cognac-chair-seat', 8.95, 4.35, 9.70, 5.05, zG + 0.20, zG + 0.44, M.cognacLeather, interiorGroup, { room: 'salon', solid: true });
    boxCat('cognac-chair-back', 9.48, 4.35, 9.72, 5.05, zG + 0.44, zG + 0.96, M.cognacLeather, interiorGroup, { room: 'salon' });
    boxCat('cognac-ottoman', 8.32, 4.48, 8.78, 4.92, zG + 0.14, zG + 0.36, M.cognacLeather, interiorGroup, { room: 'salon' });
    boxCat('brass-arc-stem', 9.70, 5.18, 9.75, 5.23, zG, zG + 1.95, M.brass, interiorGroup, { room: 'salon' });
    boxCat('brass-arc-arm', 9.15, 4.78, 9.75, 5.22, zG + 1.92, zG + 1.97, M.brass, interiorGroup, { room: 'salon' });
    boxCat('brass-arc-shade', 9.02, 4.65, 9.32, 4.95, zG + 1.72, zG + 1.92, M.brass, interiorGroup, { room: 'salon' });
    boxCat('brass-arc-glow', 9.06, 4.69, 9.28, 4.91, zG + 1.69, zG + 1.73, M.lampGlow, interiorGroup, { room: 'salon', castShadow: false });
    // 3 dębowe półki ścienne na wschodniej ścianie wykusza salonu + ceramika
    for (const [si, sz] of [[0, zG + 1.25], [1, zG + 1.72], [2, zG + 2.18]]) {
      boxCat(`salon-shelf-${si}`, 10.14, 1.45, 10.40, 2.75, sz, sz + 0.05, M.oak, interiorGroup, { room: 'salon' });
    }
    boxCat('shelf-vase-1', 10.18, 1.75, 10.34, 1.95, zG + 2.23, zG + 2.55, M.linen, interiorGroup, { room: 'salon' });
    boxCat('shelf-vase-2', 10.18, 2.20, 10.34, 2.38, zG + 1.30, zG + 1.52, M.accentBlue, interiorGroup, { room: 'salon' });
  }
  addPlant('salon-nw', 5.20, 0.85, zG, 'salon', 1.65);
  addPlant('salon-w', 0.82, 4.05, zG, 'salon', 1.45);
  addPlant('salon-kominek', 9.52, 5.15, zG, 'salon', 1.25);

  // PARTER — Gabinet (biurko z monitorem i fotelem, sofa z poduszkami, regał z książkami, dywan, roślina)
  boxCat('gabinet-biurko', 12.90, 3.85, 14.70, 4.55, zG + 0.70, zG + 0.75, M.oak, interiorGroup, { room: 'gabinet', solid: true });
  boxCat('gabinet-biurko-n1', 12.95, 3.90, 13.02, 4.50, zG, zG + 0.70, M.charcoal, interiorGroup, { room: 'gabinet' });
  boxCat('gabinet-biurko-n2', 14.58, 3.90, 14.65, 4.50, zG, zG + 0.70, M.charcoal, interiorGroup, { room: 'gabinet' });
  boxCat('gabinet-monitor', 13.45, 3.95, 14.15, 4.00, zG + 0.88, zG + 1.28, M.screen, interiorGroup, { room: 'gabinet' });
  boxCat('gabinet-fotel', 13.55, 4.70, 14.10, 5.22, zG, zG + 0.92, M.charcoal, interiorGroup, { room: 'gabinet' });
  boxCat('gabinet-sofa', 10.80, 3.80, 12.50, 4.65, zG, zG + 0.44, M.linen, interiorGroup, { room: 'gabinet', solid: true });
  boxCat('gabinet-sofa-back', 10.80, 3.80, 12.50, 4.00, zG + 0.44, zG + 0.82, M.linen, interiorGroup, { room: 'gabinet' });
  boxCat('gabinet-szafa', 12.40, 6.38, 14.90, 6.92, zG, zG + 2.35, M.oak, interiorGroup, { room: 'gabinet', solid: true });
  boxCat('gabinet-ksiazki', 12.55, 6.42, 13.65, 6.62, zG + 1.35, zG + 1.65, M.accentBlue, interiorGroup, { room: 'gabinet' });
  flatPlate('gabinet-dywan', 11.20, 4.85, 13.40, 6.15, zG + 0.015, M.fabric, interiorGroup, { room: 'gabinet', kind: 'furniture' });
  addPlant('gabinet', 14.62, 5.95, zG, 'gabinet', 1.30);
  addPendant('gabinet', 12.80, 5.30, zGC, zGC - 0.25, 0.36, 0.36, 'gabinet');

  // PARTER — Łazienka (KROK 5: błękitne zellige, okrągła umywalka z mosiężną baterią i okrągłe podświetlane lustro w adaptacji!)
  boxCat('laz-p-prysznic', 8.46, 9.12, 9.40, 10.24, zG, zG + 0.05, M.tileFloor, interiorGroup, { room: 'lazienka', solid: true });
  boxCat('laz-p-szyba', 9.38, 9.12, 9.41, 9.95, zG + 0.05, zG + 2.05, M.railGlass, interiorGroup, { room: 'lazienka', castShadow: false });
  addCyl('laz-p-deszczownica', 8.85, 9.70, zG + 2.08, zG + 2.13, 0.14, 0.14, isAdapt ? M.brass : M.chrome, 'lazienka', 16);
  boxCat('laz-p-umywalka', 9.75, 9.82, 10.55, 10.26, zG + 0.45, zG + 0.85, M.oak, interiorGroup, { room: 'lazienka', solid: true });
  addCyl('laz-p-misa', 10.15, 10.02, zG + 0.85, zG + 0.98, 0.17, 0.21, M.appliance, 'lazienka', 18);
  addCyl('laz-p-bateria', 10.15, 10.20, zG + 0.85, zG + 1.08, 0.015, 0.015, isAdapt ? M.brass : M.chrome, 'lazienka', 10);
  if (isAdapt) {
    boxCat('laz-p-zellige', 8.45, 10.25, 11.65, 10.275, zG, zG + 2.65, M.zelligeBlue, interiorGroup, { room: 'lazienka' });
    // Okrągłe lustro równoległe dokładnie do ściany (rotation.z = angle), bez wcinania się w ścianę!
    const mw = toWorld(10.15, 10.205);
    const mir = addMesh(new THREE.CylinderGeometry(0.36, 0.36, 0.02, 28), M.mirror, interiorGroup, 'felicje-191-laz-p-lustro', { kind: 'furniture', room: 'lazienka' });
    mir.position.set(mw[0], mw[1], zG + 1.55);
    mir.rotation.set(0, 0, angle);
    const hw = toWorld(10.15, 10.228);
    const halo = addMesh(new THREE.CylinderGeometry(0.39, 0.39, 0.015, 28), M.lampGlow, interiorGroup, 'felicje-191-laz-p-lustro-led', { kind: 'furniture', room: 'lazienka' });
    halo.position.set(hw[0], hw[1], zG + 1.55);
    halo.rotation.set(0, 0, angle);
    halo.castShadow = false;
  } else {
    boxCat('laz-p-lustro', 9.82, 10.22, 10.48, 10.25, zG + 1.15, zG + 1.95, M.mirror, interiorGroup, { room: 'lazienka' });
  }
  boxCat('laz-p-wc', 10.95, 9.72, 11.45, 10.26, zG + 0.12, zG + 0.44, M.appliance, interiorGroup, { room: 'lazienka', solid: true });
  boxCat('laz-p-grzejnik', 11.61, 9.25, 11.65, 9.80, zG + 0.75, zG + 1.85, isAdapt ? M.brass : M.charcoal, interiorGroup, { room: 'lazienka' });

  // PARTER — Kotłownia (wariant G2E OZE: hydrobox pompy ciepła + zasobnik CWU + centrala rekuperacji + rozdzielnia + zlew)
  boxCat('kotlownia-kociol', 14.15, 8.65, 14.92, 9.35, zG + 0.45, zG + 1.85, M.appliance, interiorGroup, { room: 'kotlownia', solid: true });
  boxCat('kotlownia-cwu', 13.25, 9.45, 13.95, 10.15, zG, zG + 1.85, M.steel, interiorGroup, { room: 'kotlownia', solid: true });
  boxCat('kotlownia-rekuperator', 14.15, 9.45, 14.92, 10.18, zG + 1.15, zG + 2.25, M.appliance, interiorGroup, { room: 'kotlownia' });
  boxCat('kotlownia-rozdzielnia', 12.40, 7.20, 12.56, 7.75, zG + 1.15, zG + 1.85, M.appliance, interiorGroup, { room: 'kotlownia' });
  boxCat('kotlownia-zlew', 11.82, 9.75, 12.22, 10.24, zG, zG + 0.85, M.appliance, interiorGroup, { room: 'kotlownia', solid: true });

  // PODDASZE — meble automatycznie przycinane pod skos dachu (nigdy nie przebijają połaci!)
  const boxAttic = (name, x0, y0, x1, y1, z0, z1, material, opts) => {
    const maxUnderRoof = Math.min(
      innerRoofZ(x0, y0), innerRoofZ(x1, y0), innerRoofZ(x1, y1), innerRoofZ(x0, y1),
    ) - 0.14;
    return boxCat(name, x0, y0, x1, y1, z0, Math.min(z1, Math.max(z0 + 0.35, maxUnderRoof)), material, interiorGroup, opts);
  };
  // PODDASZE — Pokój lewy górny (A)
  boxAttic('pokoj-a-lozko', 0.55, 3.80, 2.55, 5.10, zA, zA + 0.48, M.linen, { room: 'pokoj-a', solid: true });
  boxAttic('pokoj-a-zaglowek', 0.52, 3.78, 0.65, 5.12, zA, zA + 0.95, M.accentBlue, { room: 'pokoj-a' });
  boxAttic('pokoj-a-poduszka', 0.70, 4.05, 1.12, 4.85, zA + 0.48, zA + 0.62, M.accentBlue, { room: 'pokoj-a' });
  boxAttic('pokoj-a-narzuta', 1.65, 3.82, 2.53, 5.08, zA + 0.48, zA + 0.54, M.accentSage, { room: 'pokoj-a' });
  boxAttic('pokoj-a-nocna', 0.55, 5.18, 1.00, 5.62, zA, zA + 0.46, M.oak, { room: 'pokoj-a' });
  boxAttic('pokoj-a-lampka', 0.70, 5.32, 0.86, 5.48, zA + 0.46, zA + 0.76, M.lampGlow, { room: 'pokoj-a', castShadow: false });
  boxAttic('pokoj-a-biurko', 1.20, 6.90, 2.75, 7.55, zA + 0.70, zA + 0.75, M.oak, { room: 'pokoj-a', solid: true });
  boxAttic('pokoj-a-biurko-n', 1.25, 6.95, 2.70, 7.50, zA, zA + 0.70, M.charcoal, { room: 'pokoj-a' });
  boxAttic('pokoj-a-monitor', 1.72, 7.38, 2.28, 7.44, zA + 0.82, zA + 1.18, M.screen, { room: 'pokoj-a' });
  boxAttic('pokoj-a-krzeslo', 1.75, 6.30, 2.22, 6.76, zA, zA + 0.85, M.fabric, { room: 'pokoj-a' });
  boxAttic('pokoj-a-szafa', 4.18, 4.30, 4.80, 6.20, zA, zA + 1.95, M.oak, { room: 'pokoj-a', solid: true });
  flatPlate('pokoj-a-dywan', 1.50, 5.20, 3.40, 6.60, zA + 0.015, M.linen, interiorGroup, { room: 'pokoj-a', kind: 'furniture' });

  // PODDASZE — Pokój lewy dolny (B)
  boxAttic('pokoj-b-lozko', 0.55, 10.40, 2.55, 11.70, zA, zA + 0.48, M.linen, { room: 'pokoj-b', solid: true });
  boxAttic('pokoj-b-zaglowek', 0.52, 10.38, 0.65, 11.72, zA, zA + 0.95, M.accentRust, { room: 'pokoj-b' });
  boxAttic('pokoj-b-poduszka', 0.70, 10.65, 1.12, 11.45, zA + 0.48, zA + 0.62, M.accentRust, { room: 'pokoj-b' });
  boxAttic('pokoj-b-narzuta', 1.65, 10.42, 2.53, 11.68, zA + 0.48, zA + 0.54, M.accentBlue, { room: 'pokoj-b' });
  boxAttic('pokoj-b-nocna', 0.55, 9.88, 1.00, 10.32, zA, zA + 0.46, M.oak, { room: 'pokoj-b' });
  boxAttic('pokoj-b-lampka', 0.70, 10.02, 0.86, 10.18, zA + 0.46, zA + 0.76, M.lampGlow, { room: 'pokoj-b', castShadow: false });
  boxAttic('pokoj-b-biurko', 1.20, 7.80, 2.75, 8.45, zA + 0.70, zA + 0.75, M.oak, { room: 'pokoj-b', solid: true });
  boxAttic('pokoj-b-biurko-n', 1.25, 7.85, 2.70, 8.40, zA, zA + 0.70, M.charcoal, { room: 'pokoj-b' });
  boxAttic('pokoj-b-monitor', 1.72, 7.90, 2.28, 7.96, zA + 0.82, zA + 1.18, M.screen, { room: 'pokoj-b' });
  boxAttic('pokoj-b-krzeslo', 1.75, 8.60, 2.22, 9.06, zA, zA + 0.85, M.fabric, { room: 'pokoj-b' });
  boxAttic('pokoj-b-szafa', 4.18, 9.20, 4.80, 11.10, zA, zA + 1.95, M.oak, { room: 'pokoj-b', solid: true });
  flatPlate('pokoj-b-dywan', 1.50, 8.95, 3.40, 10.30, zA + 0.015, M.linen, interiorGroup, { room: 'pokoj-b', kind: 'furniture' });

  // PODDASZE — Łazienka (KROK 5: okrągłe umywalki nablatowe, mosiężne baterie, błękitne zellige w adaptacji)
  boxAttic('laz-g-wanna', 5.02, 9.90, 5.85, 11.75, zA, zA + 0.56, M.appliance, { room: 'lazienka-poddasze', solid: true });
  boxAttic('laz-g-wc', 6.35, 11.15, 6.85, 11.78, zA + 0.12, zA + 0.44, M.appliance, { room: 'lazienka-poddasze', solid: true });
  boxAttic('laz-g-bidet', 7.05, 11.15, 7.55, 11.78, zA + 0.12, zA + 0.44, M.appliance, { room: 'lazienka-poddasze', solid: true });
  boxAttic('laz-g-umywalki', 8.70, 9.45, 9.30, 11.25, zA + 0.42, zA + 0.84, M.oak, { room: 'lazienka-poddasze', solid: true });
  addCyl('laz-g-misa-1', 9.00, 9.92, zA + 0.84, zA + 0.97, 0.17, 0.21, M.appliance, 'lazienka-poddasze', 18);
  addCyl('laz-g-misa-2', 9.00, 10.78, zA + 0.84, zA + 0.97, 0.17, 0.21, M.appliance, 'lazienka-poddasze', 18);
  addCyl('laz-g-bat-1', 9.22, 9.92, zA + 0.84, zA + 1.08, 0.015, 0.015, isAdapt ? M.brass : M.chrome, 'lazienka-poddasze', 10);
  addCyl('laz-g-bat-2', 9.22, 10.78, zA + 0.84, zA + 1.08, 0.015, 0.015, isAdapt ? M.brass : M.chrome, 'lazienka-poddasze', 10);
  if (isAdapt) boxAttic('laz-g-zellige', 9.28, 9.10, 9.31, 11.80, zA, zA + 2.30, M.zelligeBlue, { room: 'lazienka-poddasze' });
  boxAttic('laz-g-lustro', 9.25, 9.55, 9.28, 11.15, zA + 1.15, zA + 2.05, M.mirror, { room: 'lazienka-poddasze' });

  // Bambusowe rolety rzymskie na oknach poddasza (KROK 5, spójność z parterem)
  if (isAdapt) {
    boxAttic('blind-pokoj-a', 0.43, 5.42, 0.52, 7.18, zA + 1.92, zA + 2.30, M.bamboo, { room: 'pokoj-a' });
    boxAttic('blind-pokoj-b', 0.43, 8.30, 0.52, 10.06, zA + 1.92, zA + 2.30, M.bamboo, { room: 'pokoj-b' });
    boxAttic('blind-pokoj-c', 14.88, 6.76, 14.97, 8.72, zA + 2.00, zA + 2.40, M.bamboo, { room: 'pokoj-c' });
  }

  // PODDASZE — Antresola (biurko dwuosobowe z widokiem na salon + regał z książkami + fotele)
  boxAttic('antresola-biurko', 6.40, 4.10, 9.00, 4.75, zA + 0.70, zA + 0.75, M.oak, { room: 'antresola', solid: true });
  boxAttic('antresola-biurko-n1', 6.45, 4.15, 6.53, 4.70, zA, zA + 0.70, M.charcoal, { room: 'antresola' });
  boxAttic('antresola-biurko-n2', 8.87, 4.15, 8.95, 4.70, zA, zA + 0.70, M.charcoal, { room: 'antresola' });
  boxAttic('antresola-monitor', 7.35, 4.20, 8.05, 4.26, zA + 0.82, zA + 1.22, M.screen, { room: 'antresola' });
  boxAttic('antresola-krzeslo-1', 6.85, 4.88, 7.35, 5.38, zA, zA + 0.88, M.fabric, { room: 'antresola' });
  boxAttic('antresola-krzeslo-2', 8.05, 4.88, 8.55, 5.38, zA, zA + 0.88, M.fabric, { room: 'antresola' });
  boxAttic('antresola-regal', 6.00, 5.95, 10.00, 6.45, zA, zA + 1.05, M.oak, { room: 'antresola', solid: true });
  boxAttic('antresola-ksiazki', 6.40, 6.02, 7.80, 6.32, zA + 1.05, zA + 1.28, M.accentRust, { room: 'antresola' });
  addPlant('antresola', 5.35, 4.15, zA, 'antresola', 1.35);

  // PODDASZE — Garderoba
  boxAttic('garderoba-szafa-n', 11.35, 3.70, 14.90, 4.30, zA, zA + 1.75, M.oak, { room: 'garderoba', solid: true });
  boxAttic('garderoba-szafa-e', 14.35, 4.35, 14.95, 5.45, zA, zA + 1.75, M.oak, { room: 'garderoba', solid: true });

  // PODDASZE — Pokój prawy (sypialnia małżeńska: łóżko king-size, zagłówek, poduszki, pufa, stoliki nocne z lampkami, komoda, obraz, dywan, roślina)
  boxAttic('pokoj-c-lozko', 12.15, 7.65, 14.15, 9.45, zA, zA + 0.50, M.linen, { room: 'pokoj-c', solid: true });
  boxAttic('pokoj-c-zaglowek', 12.08, 9.36, 14.22, 9.50, zA, zA + 1.15, M.accentSage, { room: 'pokoj-c' });
  boxAttic('pokoj-c-pufa', 12.40, 7.15, 13.90, 7.55, zA, zA + 0.42, M.accentSage, { room: 'pokoj-c' });
  boxAttic('pokoj-c-obraz-rama', 12.55, 9.46, 13.75, 9.51, zA + 1.38, zA + 2.02, M.charcoal, { room: 'pokoj-c' });
  boxAttic('pokoj-c-obraz-plotno', 12.60, 9.44, 13.70, 9.47, zA + 1.43, zA + 1.97, M.accentRust, { room: 'pokoj-c' });
  boxAttic('pokoj-c-poduszka-1', 12.35, 8.95, 13.05, 9.32, zA + 0.50, zA + 0.66, M.accentSage, { room: 'pokoj-c' });
  boxAttic('pokoj-c-poduszka-2', 13.25, 8.95, 13.95, 9.32, zA + 0.50, zA + 0.66, M.accentSage, { room: 'pokoj-c' });
  boxAttic('pokoj-c-narzuta', 12.18, 7.68, 14.12, 8.38, zA + 0.50, zA + 0.56, M.accentRust, { room: 'pokoj-c' });
  boxAttic('pokoj-c-nocna-1', 11.55, 8.95, 12.05, 9.45, zA, zA + 0.48, M.oak, { room: 'pokoj-c' });
  boxAttic('pokoj-c-nocna-2', 14.25, 8.95, 14.75, 9.45, zA, zA + 0.48, M.oak, { room: 'pokoj-c' });
  boxAttic('pokoj-c-lampka-1', 11.72, 9.12, 11.88, 9.28, zA + 0.48, zA + 0.80, M.lampGlow, { room: 'pokoj-c', castShadow: false });
  boxAttic('pokoj-c-lampka-2', 14.42, 9.12, 14.58, 9.28, zA + 0.48, zA + 0.80, M.lampGlow, { room: 'pokoj-c', castShadow: false });
  boxAttic('pokoj-c-komoda', 12.70, 5.70, 14.45, 6.20, zA, zA + 0.85, M.oak, { room: 'pokoj-c', solid: true });
  flatPlate('pokoj-c-dywan', 11.80, 6.90, 14.50, 9.10, zA + 0.015, M.fabric, interiorGroup, { room: 'pokoj-c', kind: 'furniture' });
  addPlant('pokoj-c', 14.55, 6.35, zA, 'pokoj-c', 1.35);

  // PODDASZE — Pralnia (słupek pralka + suszarka, blat roboczy, zlew, kosze na pranie)
  boxAttic('pralnia-blat', 11.70, 9.70, 13.70, 10.35, zA, zA + 0.88, M.appliance, { room: 'pralnia', solid: true });
  boxAttic('pralnia-suszarka', 13.75, 9.70, 14.40, 10.35, zA, zA + 1.72, M.appliance, { room: 'pralnia', solid: true });
  boxAttic('pralnia-kosz-1', 11.85, 11.15, 12.35, 11.65, zA, zA + 0.55, M.linen, { room: 'pralnia' });
  boxAttic('pralnia-kosz-2', 12.45, 11.15, 12.95, 11.65, zA, zA + 0.55, M.accentSage, { room: 'pralnia' });

  // PODDASZE — Strych ocieplony (strefa rekreacji/siłowni wg rzutu: ławeczka, bieżnia, szafki)
  boxAttic('strych-szafka', 8.50, 12.60, 9.35, 15.80, zA, zA + 1.05, M.oak, { room: 'strych', solid: true });
  boxAttic('strych-bieznia', 12.60, 13.40, 13.45, 15.30, zA, zA + 0.22, M.charcoal, { room: 'strych', solid: true });
  boxAttic('strych-bieznia-panel', 12.60, 13.40, 13.45, 13.65, zA + 0.22, zA + 1.28, M.charcoal, { room: 'strych' });
  boxAttic('strych-lawka', 10.80, 14.80, 11.40, 16.05, zA, zA + 0.48, M.charcoal, { room: 'strych' });
  flatPlate('strych-mata', 10.30, 13.20, 13.80, 16.30, zA + 0.015, M.fabric, interiorGroup, { room: 'strych', kind: 'furniture' });

  // =========================================================================
  // 8b. ANIMOWANE DRZWI OTWIERANE PRZY ZBLIŻENIU (jak na działce /193)
  // =========================================================================
  const walkDoors = [];
  const addWalkDoor = ({ id, axis, s0, s1, c, z0, h = 2.04, swing = 1, leafMat = M.intWall, handleMat = M.frame, parent = interiorGroup, exterior = false }) => {
    const width = Math.max(0.55, s1 - s0 - 0.08);
    const thick = exterior ? 0.07 : 0.045;
    const hingeS = s0 + 0.04;
    const [hx, hy] = axis === 'x' ? [hingeS, c] : [c, hingeS];
    const [cx, cy] = axis === 'x' ? [(s0 + s1) / 2, c] : [c, (s0 + s1) / 2];
    const hw = toWorld(hx, hy);
    // Kierunek wzdłuż skrzydła w układzie świata: +x = -U (angle + PI), +y = +V (angle + PI/2)
    const closedYaw = axis === 'x' ? angle + Math.PI : angle + Math.PI / 2;
    const pivot = new THREE.Group();
    pivot.name = 'felicje-191-door-' + id;
    pivot.position.set(hw[0], hw[1], z0);
    pivot.rotation.z = closedYaw;
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(width, thick, h), leafMat);
    leaf.position.set(width / 2, 0, h / 2);
    leaf.castShadow = true;
    leaf.receiveShadow = true;
    pivot.add(leaf);
    // Klamki / pochwyt po obu stronach skrzydła
    const handleLen = exterior ? 0.90 : 0.13;
    const handleZ = exterior ? 1.15 : 1.02;
    const handleGeom = exterior ? new THREE.BoxGeometry(0.03, 0.035, handleLen) : new THREE.BoxGeometry(handleLen, 0.03, 0.025);
    for (const side of [-1, 1]) {
      const hMesh = new THREE.Mesh(handleGeom, handleMat);
      hMesh.position.set(width - 0.11, side * (thick / 2 + 0.025), handleZ);
      pivot.add(hMesh);
    }
    pivot.userData = { kind: 'walk-door', parcel: '191', id, cx, cy, z0, closedYaw, swing, open: 0 };
    parent.add(pivot);
    walkDoors.push(pivot);
  };

  // Drzwi zewnętrzne (frontowe z pochwytem + kotłownia)
  addWalkDoor({ id: 'front-entry', axis: 'x', s0: 6.96, s1: 7.98, c: 12.03, z0: zG, h: 2.06, swing: -1, leafMat: M.frontDoor, handleMat: M.chrome, parent: shellGroup, exterior: true });
  addWalkDoor({ id: 'kotlownia-ext', axis: 'y', s0: 7.25, s1: 8.30, c: 15.19, z0: zG, h: 2.06, swing: 1, leafMat: M.frontDoor, handleMat: M.chrome, parent: shellGroup, exterior: true });
  // Drzwi wewnętrzne parteru
  addWalkDoor({ id: 'wiatrolap-hol', axis: 'x', s0: 7.08, s1: 8.00, c: 9.01, z0: zG, swing: 1, leafMat: M.oak });
  addWalkDoor({ id: 'wiatrolap-garaz', axis: 'y', s0: 10.70, s1: 11.60, c: 8.23, z0: zG, swing: -1, leafMat: M.frontDoor });
  addWalkDoor({ id: 'hol-lazienka', axis: 'x', s0: 9.95, s1: 10.75, c: 9.01, z0: zG, swing: -1, leafMat: M.oak });
  addWalkDoor({ id: 'hol-gabinet', axis: 'x', s0: 10.80, s1: 11.65, c: 7.01, z0: zG, swing: 1, leafMat: M.oak });
  addWalkDoor({ id: 'hol-kotlownia', axis: 'y', s0: 7.80, s1: 8.65, c: 12.31, z0: zG, swing: -1, leafMat: M.oak });
  addWalkDoor({ id: 'kotlownia-garaz', axis: 'x', s0: 13.00, s1: 13.90, c: 10.43, z0: zG, swing: -1, leafMat: M.frontDoor });
  addWalkDoor({ id: 'kuchnia-spizarnia', axis: 'y', s0: 9.85, s1: 10.65, c: 4.75, z0: zG, swing: -1, leafMat: M.oak });
  // Drzwi wewnętrzne poddasza
  addWalkDoor({ id: 'korytarz-pokoj-a', axis: 'y', s0: 6.45, s1: 7.35, c: 4.89, z0: zA, swing: 1, leafMat: M.oak });
  addWalkDoor({ id: 'korytarz-pokoj-b', axis: 'y', s0: 7.95, s1: 8.85, c: 4.89, z0: zA, swing: 1, leafMat: M.oak });
  addWalkDoor({ id: 'korytarz-lazienka-g', axis: 'x', s0: 7.10, s1: 7.95, c: 9.01, z0: zA, swing: -1, leafMat: M.oak });
  addWalkDoor({ id: 'korytarz-pokoj-c', axis: 'y', s0: 6.30, s1: 7.20, c: 11.23, z0: zA, swing: -1, leafMat: M.oak });
  addWalkDoor({ id: 'pokoj-c-garderoba', axis: 'x', s0: 11.65, s1: 12.45, c: 5.59, z0: zA, swing: 1, leafMat: M.oak });
  addWalkDoor({ id: 'korytarz-pralnia', axis: 'y', s0: 10.45, s1: 11.30, c: 11.23, z0: zA, swing: -1, leafMat: M.oak });
  addWalkDoor({ id: 'korytarz-strych', axis: 'x', s0: 9.90, s1: 10.80, c: 11.94, z0: zA, swing: -1, leafMat: M.oak });

  // Animowana brama garażowa segmentowa (500/225) — unosi się płynnie przy zbliżeniu z garażu lub podjazdu!
  const garageDoorPanels = [];
  const gDoorH = 2.25;
  const gPanelCount = 4;
  const gPanelH = gDoorH / gPanelCount;
  for (let pi = 0; pi < gPanelCount; pi++) {
    const pz0 = zG + pi * gPanelH;
    const pz1 = pz0 + gPanelH - 0.018;
    const panel = wallPrism(`garage-door-panel-${pi}`, 'x', 9.21, 14.21, 17.24, 17.34, pz0, pz0, pz1, pz1, M.garageDoor, shellGroup, { kind: 'garage-door', parcel: '191' });
    if (panel) garageDoorPanels.push({ mesh: panel, index: pi });
  }
  let garageDoorOpen = 0;

  const lastDoorEye = [Infinity, Infinity, Infinity];
  const updateHallDoors = (cameraPosition) => {
    const ex = cameraPosition ? cameraPosition.x : Infinity;
    const ey = cameraPosition ? cameraPosition.y : Infinity;
    const ez = cameraPosition ? cameraPosition.z : Infinity;
    if (ex === lastDoorEye[0] && ey === lastDoorEye[1] && ez === lastDoorEye[2]) return false;
    lastDoorEye[0] = ex; lastDoorEye[1] = ey; lastDoorEye[2] = ez;
    const [catX, catY] = Number.isFinite(ex) ? worldToCat([ex, ey]) : [Infinity, Infinity];
    let changed = false;
    for (const door of walkDoors) {
      const d = door.userData;
      let open = 0;
      if (Number.isFinite(ez) && ez >= d.z0 && ez <= d.z0 + 2.65) {
        const dist = Math.hypot(catX - d.cx, catY - d.cy);
        open = 1 - THREE.MathUtils.smoothstep(dist, 0.45, 1.35);
      }
      if (Math.abs(open - d.open) > 1e-4) {
        d.open = open;
        door.rotation.z = d.closedYaw + d.swing * Math.PI * 0.5 * open;
        changed = true;
      }
    }
    // Brama garażowa (x = 9.21..14.21, y = 17.29): otwiera się płynnie przy zbliżeniu od środka lub z podjazdu
    let gOpen = 0;
    if (Number.isFinite(ez) && ez < zA) {
      const clampedX = Math.max(9.21, Math.min(14.21, catX));
      const gDist = Math.hypot(catX - clampedX, catY - 17.29);
      gOpen = 1 - THREE.MathUtils.smoothstep(gDist, 1.1, 3.6);
    }
    if (Math.abs(gOpen - garageDoorOpen) > 1e-4) {
      garageDoorOpen = gOpen;
      const lift = gOpen * (gDoorH - 0.12);
      for (const p of garageDoorPanels) {
        p.mesh.position.z = lift;
        p.mesh.visible = (zG + p.index * gPanelH + lift) < (zGC - 0.05);
      }
      changed = true;
    }
    return changed;
  };

  // =========================================================================
  // 9. NAWIGACJA SPACERU 3D
  // =========================================================================
  // Start spaceru ("Wnętrze /191") w salonie z widokiem na wykusz, kominek i ogród
  navigation.entry = [...toWorld(5.65, 4.95), zG];
  const lookVec = [toWorld(7.66, 1.80)[0] - navigation.entry[0], toWorld(7.66, 1.80)[1] - navigation.entry[1]];
  const lookLen = Math.hypot(lookVec[0], lookVec[1]) || 1;
  navigation.entryDirection = [lookVec[0] / lookLen, lookVec[1] / lookLen];
  navigation.ceilingHeight = ([wx, wy]) => {
    const [cx, cy] = worldToCat([wx, wy]);
    if (cx < 0 || cx > S.widthM || cy < 0 || cy > S.depthM) return Infinity;
    const zRoof = innerRoofZ(cx, cy);
    return Number.isFinite(zRoof) ? Math.max(zGC, zRoof - 0.05) : Infinity;
  };

  const rooms = S.rooms.map((r) => ({ ...r, source: 'archon-me122419a0b30c' }));
  interiorGroup.userData = {
    kind: 'walkable-interior',
    parcel: '191',
    rooms: rooms.length,
    levels: { ground: zG, attic: zA },
    source: S.catalogueUrl,
  };

  return {
    shellGroup,
    interiorGroup,
    roofWindowsGroup,
    group: interiorGroup,
    navigation,
    rooms,
    updateHallDoors,
    walkDoors,
    metadata: { ...house.metadata, project: S.name, archonCode: S.code },
    localToWorld: toWorld,
    roof,
    frame,
  };
}
