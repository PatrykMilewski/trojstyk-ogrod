const atticHeightColors = ['#eb9978', '#f4d683', '#9bd3bb'];
const atticCm = metres => Math.round(metres * 100);

export function iconAtticPlan(data, section) {
  const {heightContours, kneeClearHeightM, eaveToFinishedWallFaceM} = data.atticSection;
  const rooms = data.rooms.filter(room => room.id.startsWith('1.')).map(room => {
    const [l, f, r, b] = room.box;
    const outline = room.outline ?? [[l, f], [r, f], [r, b], [l, b]];
    return {...room, outline};
  });
  const upper = data.levels.upper;
  const point = (x, y) => {
    const room = rooms.find(({outline, box: [l, f, r, b]}) => {
      if (x < l || x > r || y < f || y > b) return false;
      return iconInteriorContains([x, y], outline) || iconInteriorContains([x - 1e-8, y - 1e-8], outline);
    });
    if (!room) return null;
    const z = section.ceiling(x, y);
    const zone = heightContours.filter(line => z - upper + 1e-8 >= line.heightM).length;
    return {room, cm: atticCm(z - upper), zone, flat: z < section.roof(x, y)};
  };

  // Both gables run parallel to the plan axes. Split at every possible change of band
  // or ceiling panel, then ask the 3D section which surface wins at the crossing.
  const offsets = heightContours.map(line => line.eaveInsetM);
  for (const [, , , , z] of section.closed) {
    offsets.push(eaveToFinishedWallFaceM + (z - upper - kneeClearHeightM) / section.pitch);
  }
  function cuts(axis) {
    const values = rooms.flatMap(({outline}) => outline.map(v => v[axis]));
    for (const panel of section.closed) values.push(panel[axis], panel[axis + 2]);
    for (const v of data.exterior.upper) {
      for (const d of offsets) values.push(v[axis] - d, v[axis] + d);
    }
    return [...new Set(values.map(atticCm))].sort((a, b) => a - b);
  }
  const xs = cuts(0), ys = cuts(1), tiles = [];
  for (let i = 1; i < xs.length; i++) {
    for (let j = 1; j < ys.length; j++) {
      const l = xs[i - 1], r = xs[i], f = ys[j - 1], b = ys[j];
      const sample = point((l + r) / 200, (f + b) / 200);
      if (sample) tiles.push({l, r, f, b, zone: sample.zone, flat: sample.flat});
    }
  }
  return {rooms, tiles, point};
}

function atticSvg(parent, tag, attributes, text = '') {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  node.textContent = text;
  parent.append(node);
  return node;
}

function atticSectionKey(svg, {heightContours, kneeClearHeightM, eaveToFinishedWallFaceM}) {
  const key = atticSvg(svg, 'g', {transform: 'translate(-1330 -126)', class: 'attic-key'});
  const knee = atticCm(kneeClearHeightM);
  const [[x1, h1], [x2, h2]] = heightContours.map(line =>
    [atticCm(line.eaveInsetM - eaveToFinishedWallFaceM), atticCm(line.heightM)]);
  const line = (d, extra) => atticSvg(key, 'path', {d, stroke: '#365949', fill: 'none', 'stroke-width': 3, ...extra});
  for (const [x, h, color] of [[x1, h1, atticHeightColors[0]], [x2, h2, atticHeightColors[1]]]) {
    const start = x === x1 ? 0 : x1, rise = x === x1 ? knee : h1;
    atticSvg(key, 'path', {d: `M${start} 0V${-rise}L${x} ${-h}V0Z`, fill: color});
    line(`M${x} 0V${-h}`, {'stroke-dasharray': '7 6'});
    atticSvg(key, 'text', {x: x - 15, y: -h - 17}, h);
    atticSvg(key, 'text', {x, y: 38}, x);
  }
  line(`M0 0V${-knee}L${x2} ${-h2} M0 0H${x2 + 15}`, {'stroke-width': 5});
  atticSvg(key, 'text', {x: -15, y: -knee - 17}, knee);
  atticSvg(key, 'text', {x: 0, y: 38}, '0');
  atticSvg(key, 'text', {x: x2 + 40, y: -h2 - 17, 'text-anchor': 'start'}, 'Wysokość (cm)');
  atticSvg(key, 'text', {x: x2 + 40, y: 38, 'text-anchor': 'start'}, 'Od ściany (cm)');
}

function drawAtticPlan(svg, plan, data) {
  const fills = [...atticHeightColors, 'url(#attic-panel)'];
  const paths = fills.map(() => '');
  for (const {l, r, b, f, zone, flat} of plan.tiles) {
    const d = `M${-r} ${-b}H${-l}V${-f}H${-r}Z`;
    paths[zone] += d;
    if (flat) paths[3] += d;
  }
  paths.forEach((d, i) => atticSvg(svg, 'path', {d, fill: fills[i], 'shape-rendering': 'crispEdges'}));
  for (const {id, name, box, outline} of plan.rooms) {
    const points = outline.map(([x, y]) => [-atticCm(x), -atticCm(y)]).join(' ');
    atticSvg(svg, 'polygon', {points, stroke: '#28463c', 'stroke-width': 5, fill: 'none'});
    const [l, f, r, b] = box;
    const [cx, cy] = id === '1.4' ? [6.64, 8.92] : [(l + r) / 2, (f + b) / 2];
    const x = -atticCm(cx), y = -atticCm(cy);
    const label = atticSvg(svg, 'text', {x, y, class: 'attic-room'}, id);
    atticSvg(label, 'tspan', {x, dy: 39}, name === 'Łazienka prywatna' ? 'Łazienka' : name);
  }
  const [l, f, r, b] = data.stairs.box.map(atticCm);
  const step = atticCm(data.stairs.tread);
  for (let y = f; y < b; y += step) {
    atticSvg(svg, 'path', {d: `M${-r} ${-y}H${-l}`, stroke: '#aab8ad', 'stroke-width': 3});
  }
  atticSvg(svg, 'text', {x: -(l + r) / 2, y: -(b + f) / 2, class: 'attic-room'}, 'Schody');
  atticSectionKey(svg, data.atticSection);
  return atticSvg(svg, 'circle', {r: 17, fill: '#173a34', stroke: '#fff', 'stroke-width': 6});
}

const atticHeightMarkup = `
<style>
#icon-attic-heights{background:#fcfbf7;color:#233f35;border:0;border-radius:14px;padding:20px;
 width:min(940px,calc(100vw - 20px));max-width:none;max-height:calc(100dvh - 20px);overscroll-behavior:contain}
#icon-attic-heights::backdrop{background:#142c28a8}
#icon-attic-heights header{display:flex;align-items:center;justify-content:space-between;margin-bottom:12px}
#icon-attic-heights h2{margin:0;font:clamp(21px,4.2vw,29px) Georgia,serif}
#icon-attic-heights button{width:44px;height:44px;font:26px/1 system-ui;padding:0}
#icon-attic-heights section{display:grid;grid-template-columns:1fr 226px;gap:20px;align-items:center}
#icon-attic-heights svg{width:100%;max-height:calc(100dvh - 130px);min-height:240px;touch-action:none;
 cursor:crosshair;user-select:none;fill:#1e3d33;text-anchor:middle;font:500 32px system-ui}
#icon-attic-heights svg:focus-visible{outline:2px solid #728e7f;outline-offset:1px}
#icon-attic-heights .attic-room{paint-order:stroke;stroke:#fcfbf7df;stroke-width:9;stroke-linejoin:round;
 font:bold 36px system-ui}
#icon-attic-heights tspan{font:600 32px system-ui}
#icon-attic-heights output{display:block;min-height:120px}
#icon-attic-heights strong{font:600 44px/1.3 system-ui;display:block;font-variant-numeric:tabular-nums}
#icon-attic-heights small{display:block;font-size:13px;margin-top:3px}
#icon-attic-heights ul{display:grid;gap:10px;padding:18px 0;border-block:1px solid #ccd5c9;list-style:none;margin:0}
#icon-attic-heights li{display:flex;align-items:center;gap:9px}
#icon-attic-heights i{width:22px;height:17px;border-radius:3px;flex-shrink:0}
#icon-attic-heights p{line-height:1.55;font-size:13px;color:#4a665a;margin:15px 0 0}
@media(max-width:740px) and (min-height:521px),(max-width:567px){
 #icon-attic-heights{padding:12px}
 #icon-attic-heights section{grid-template-columns:1fr;gap:12px}
 #icon-attic-heights aside{display:contents}
 #icon-attic-heights output{grid-row:1;display:grid;grid-template-columns:auto 1fr;gap:0 12px;min-height:50px;align-items:center}
 #icon-attic-heights strong{grid-row:span 2;font-size:clamp(24px,7vw,34px);min-width:4.15em}
 #icon-attic-heights ul{grid-template-columns:1fr 1fr;font-size:12px;padding:12px 0;gap:8px 4px}
 #icon-attic-heights p{margin:0;font-size:12px}
 #icon-attic-heights svg{max-height:calc(100dvh - 300px)}
}
@media(max-width:540px),(max-height:520px){
 #icon-attic-heights .attic-key{font-size:39px}
 #icon-attic-heights .attic-room{font-size:48px;dominant-baseline:central}
 #icon-attic-heights tspan{display:none}
}
@media(min-width:568px) and (max-height:520px){
 #icon-attic-heights{padding:10px 14px}
 #icon-attic-heights header{margin:0}
 #icon-attic-heights h2{font-size:21px}
 #icon-attic-heights section{grid-template-columns:1fr 240px;gap:12px}
 #icon-attic-heights svg{max-height:calc(100dvh - 90px);min-height:200px}
 #icon-attic-heights output{min-height:76px;font-size:13px}
 #icon-attic-heights strong{font-size:24px}
 #icon-attic-heights ul{font-size:11px;grid-template-columns:1fr 1fr;gap:5px;padding:8px 0}
 #icon-attic-heights li{gap:4px}
 #icon-attic-heights i{width:12px;height:12px}
 #icon-attic-heights p{font-size:11px;margin:6px 0 0}
}
@media(pointer:coarse),(max-width:360px){#icon-attic-heights .attic-keyboard{display:none}}
</style>
<header><h2>Wysokość pod skosami</h2><button type="button" aria-label="Zamknij mapę wysokości">×</button></header>
<section>
 <svg viewBox="-1430 -1230 1400 1200" tabindex="0" role="application" aria-label="Rzut poddasza domu 193" aria-describedby="attic-instruction">
  <defs><pattern id="attic-panel" width="22" height="22" patternUnits="userSpaceOnUse">
   <path d="M0 22L22 0" stroke="#28594c" stroke-opacity=".46" stroke-width="4"/>
  </pattern></defs>
 </svg>
 <aside>
  <output aria-atomic="true"><strong></strong><b></b><small></small></output>
  <ul>
   <li><i style="background:${atticHeightColors[0]}"></i>poniżej 140 cm</li>
   <li><i style="background:${atticHeightColors[1]}"></i>140–219 cm</li>
   <li><i style="background:${atticHeightColors[2]}"></i>od 220 cm</li>
   <li><i style="background:repeating-linear-gradient(135deg,#9bd3bb 0 5px,#629985 5px 7px)"></i>płaski sufit</li>
  </ul>
  <p id="attic-instruction">Wskaż miejsce na rzucie.<span class="attic-keyboard"> Strzałki przesuwają punkt o 10 cm, a z klawiszem Shift o 1 cm.</span></p>
  <p>Wysokość od podłogi według modelu, bez wnęk okien dachowych.</p>
 </aside>
</section>`;

function atticMeasurement(dialog, plan, data) {
  const svg = dialog.querySelector('svg');
  const marker = drawAtticPlan(svg, plan, data);
  const [height, name, surface] = dialog.querySelector('output').children;
  let x, y;
  function show(left, front) {
    x = left;
    y = front;
    marker.setAttribute('cx', -x);
    marker.setAttribute('cy', -y);
    const sample = plan.point(x / 100, y / 100);
    height.textContent = sample ? sample.cm + ' cm' : '—';
    name.textContent = sample ? sample.room.id + ' ' + sample.room.name : 'Poza pomieszczeniem';
    surface.textContent = sample ? sample.flat ? 'Płaski sufit' : 'Skos' : 'Wskaż podłogę';
  }
  function pointer(event) {
    const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(svg.getScreenCTM().inverse());
    if (p.x > -30 || p.x < -1430 || p.y > -30 || p.y < -1230) return;
    show(Math.round(-p.x), Math.round(-p.y));
  }
  svg.addEventListener('pointerdown', pointer);
  svg.addEventListener('pointermove', pointer);
  svg.addEventListener('keydown', event => {
    const step = event.shiftKey ? 1 : 10;
    const delta = {ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step]}[event.key];
    if (!delta) return;
    event.preventDefault();
    show(Math.max(50, Math.min(1414, x + delta[0])), Math.max(50, Math.min(1221, y + delta[1])));
  });
  show(152, 720);
}

export function setupIconAtticHeights({data, section, button}) {
  let dialog;
  function open() {
    if (!dialog) {
      dialog = document.createElement('dialog');
      dialog.id = 'icon-attic-heights';
      dialog.setAttribute('aria-label', 'Wysokość pod skosami w domu 193');
      dialog.innerHTML = atticHeightMarkup;
      dialog.querySelector('button').addEventListener('click', () => dialog.close());
      dialog.addEventListener('keydown', event => event.stopPropagation());
      dialog.addEventListener('close', () => {
        const target = button.getClientRects().length ? button : document.getElementById('views-toggle');
        target?.focus({preventScroll: true});
      });
      atticMeasurement(dialog, iconAtticPlan(data, section), data);
      document.body.append(dialog);
    }
    dialog.showModal();
  }
  button.addEventListener('click', open);
  return open;
}
