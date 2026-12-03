const stage = document.querySelector('#overview-stage');
const canvas = document.querySelector('#overview-canvas');
const status = document.querySelector('#overview-status');
const controls = document.querySelectorAll('[data-overview-action], [data-overview-focus]');
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const defaultAngle = Math.atan2(75, 110);
const defaultTilt = Math.atan2(104, Math.hypot(75, 110));

const vertexSource = `
attribute vec3 position;
attribute vec3 color;
uniform vec3 target, right, up, depth;
varying lowp vec3 tint;
void main() {
  vec3 p = position - target;
  gl_Position = vec4(dot(p, right), dot(p, up), dot(p, depth), 1.0);
  tint = color;
}`;
const fragmentSource = `
precision mediump float;
varying lowp vec3 tint;
void main() { gl_FragColor = vec4(tint, 1.0); }`;

function compile(gl, kind, source) {
  const shader = gl.createShader(kind);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error('shader');
  return shader;
}

function prepareGeometry(meshes) {
  const vertices = meshes.reduce((sum, mesh) => sum + mesh.indices.length, 0);
  if (!vertices) throw Error('empty geometry');
  const output = new Float32Array(vertices * 6);
  let offset = 0;
  for (const {color, positions, indices} of meshes) {
    const rgb = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16) / 255);
    for (let i = 0; i < indices.length; i += 3) {
      const a = indices[i] * 3, b = indices[i + 1] * 3, c = indices[i + 2] * 3;
      const ux = positions[b] - positions[a], uy = positions[b + 1] - positions[a + 1], uz = positions[b + 2] - positions[a + 2];
      const vx = positions[c] - positions[a], vy = positions[c + 1] - positions[a + 1], vz = positions[c + 2] - positions[a + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const length = Math.hypot(nx, ny, nz) || 1;
      const side = nz < -length * 0.01 ? -1 : 1;
      const sun = side * (-0.45 * nx - 0.42 * ny + 0.79 * nz) / length;
      const shade = 0.75 + 0.29 * Math.max(0, sun);
      for (let j = 0; j < 3; j++) {
        const p = indices[i + j] * 3;
        output[offset++] = positions[p];
        output[offset++] = positions[p + 1];
        output[offset++] = positions[p + 2];
        output[offset++] = rgb[0] * shade;
        output[offset++] = rgb[1] * shade;
        output[offset++] = rgb[2] * shade;
      }
    }
  }
  return output;
}

function makeRenderer(gl, data) {
  const program = gl.createProgram();
  gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, vertexSource));
  gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, fragmentSource));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error('link');
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  for (const [name, offset] of [['position', 0], ['color', 12]]) {
    const attribute = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(attribute);
    gl.vertexAttribPointer(attribute, 3, gl.FLOAT, false, 24, offset);
  }
  const [target, right, up, depth] = ['target', 'right', 'up', 'depth'].map(name => gl.getUniformLocation(program, name));
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);
  gl.clearColor(0, 0, 0, 0);
  const count = data.length / 6;
  return (camera, frame) => {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform3fv(target, camera.target);
    gl.uniform3f(right, frame.ca / frame.halfWidth, frame.sa / frame.halfWidth, 0);
    gl.uniform3f(up, -frame.sa * frame.st / frame.halfHeight, frame.ca * frame.st / frame.halfHeight, frame.ct / frame.halfHeight);
    gl.uniform3f(depth, -frame.sa * frame.ct / frame.range, frame.ca * frame.ct / frame.range, -frame.st / frame.range);
    gl.drawArrays(gl.TRIANGLES, 0, count);
  };
}

function setFraming(camera, scene) {
  const [x0, y0, x1, y1] = scene.bounds;
  if (camera.focus !== 'all') {
    camera.span = camera.focus === 'garden' ? [23, 19] : [37, 32];
    return;
  }
  const points = scene.framePoints || [[x0, y0], [x0, y1], [x1, y0], [x1, y1]];
  const sa = Math.sin(camera.angle), ca = Math.cos(camera.angle);
  const st = Math.sin(camera.tilt), ct = Math.cos(camera.tilt);
  const horizontal = points.map(([x, y]) => x * ca + y * sa);
  const vertical = points.map(([x, y]) => -x * sa * st + y * ca * st);
  const left = Math.min(...horizontal), right = Math.max(...horizontal);
  const bottom = Math.min(...vertical), top = Math.max(...vertical) + 7 * ct;
  camera.span = [right - left, top - bottom];
  const centerX = (right + left) / 2;
  const centerY = ((top + bottom) / 2 - camera.target[2] * ct) / st;
  camera.target[0] = centerX * ca - centerY * sa;
  camera.target[1] = centerX * sa + centerY * ca;
}

function frameFor(camera, scene) {
  const {angle, tilt, zoom} = camera;
  const sa = Math.sin(angle), ca = Math.cos(angle), st = Math.sin(tilt), ct = Math.cos(tilt);
  const aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
  const [width, height] = camera.span;
  const halfHeight = Math.max(height / 0.77, width / (aspect * 0.89)) / (2 * zoom);
  const [x0, y0, x1, y1] = scene.bounds;
  return {sa, ca, st, ct, halfHeight, halfWidth: halfHeight * aspect, range: Math.max(220, Math.hypot(x1 - x0, y1 - y0) * 3)};
}

function navigation(camera, frame) {
  const zoomBy = scale => { camera.zoom = clamp(camera.zoom * scale, 0.22, 16); };
  function pan(dx, dy) {
    const {ca, sa, st, halfHeight} = frame();
    const meters = 2 * halfHeight / canvas.clientHeight;
    camera.target[0] -= meters * (dx * ca + dy * sa / st);
    camera.target[1] -= meters * (dx * sa - dy * ca / st);
  }
  function orbit(dx, dy) {
    camera.angle -= dx * 0.009;
    camera.tilt = clamp(camera.tilt + dy * 0.008, 0.18, Math.PI / 2);
  }
  return {orbit, pan, zoomBy};
}

function connectPointers({orbit, pan, zoomBy}, repaint) {
  const contacts = new Map();
  function pairGeometry() {
    const [a, b] = contacts.values();
    return {x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, distance: Math.hypot(a.x - b.x, a.y - b.y)};
  }
  canvas.addEventListener('contextmenu', event => event.preventDefault());
  canvas.addEventListener('pointerdown', event => {
    if (contacts.size >= 2) return;
    contacts.set(event.pointerId, {x: event.clientX, y: event.clientY});
    canvas.setPointerCapture(event.pointerId);
    canvas.classList.add('is-dragging');
  });
  canvas.addEventListener('pointermove', event => {
    const previous = contacts.get(event.pointerId);
    if (!previous) return;
    const oldPair = contacts.size === 2 ? pairGeometry() : null;
    const next = {x: event.clientX, y: event.clientY};
    contacts.set(event.pointerId, next);
    if (oldPair) {
      const pair = pairGeometry();
      pan(pair.x - oldPair.x, pair.y - oldPair.y);
      if (oldPair.distance > 1 && pair.distance > 1) zoomBy(pair.distance / oldPair.distance);
    } else if ((event.buttons & 6) || event.shiftKey) pan(next.x - previous.x, next.y - previous.y);
    else orbit(next.x - previous.x, next.y - previous.y);
    repaint();
  });
  const release = event => {
    contacts.delete(event.pointerId);
    if (!contacts.size) canvas.classList.remove('is-dragging');
  };
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(name, release);
}

function connectInput(navigate, repaint, action) {
  const {orbit, pan, zoomBy} = navigate;
  connectPointers(navigate, repaint);
  canvas.addEventListener('wheel', event => {
    event.preventDefault();
    const pixels = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? canvas.clientHeight : 1;
    zoomBy(Math.exp(clamp(-event.deltaY * pixels * 0.0025, -0.75, 0.75)));
    repaint();
  }, {passive: false});
  canvas.addEventListener('keydown', event => {
    const steps = {ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, -12], ArrowDown: [0, 12]};
    if (steps[event.key]) (event.shiftKey ? pan : orbit)(...steps[event.key]);
    else if (['=', '+', '-'].includes(event.key)) zoomBy(event.key === '-' ? 0.8 : 1.25);
    else if (event.key === 'Home') action('reset');
    else return;
    event.preventDefault();
    repaint();
  });
}

function showFallback() {
  canvas.hidden = true;
  stage.dataset.ready = 'fallback';
  window.renderReady = false;
  for (const button of controls) button.disabled = true;
  status.hidden = false;
  status.textContent = 'Widok 3D jest niedostępny. ';
  const link = document.createElement('a');
  link.href = stage.dataset.plan || './plan-kontrolny.svg';
  link.textContent = 'Otwórz plan w pełnym rozmiarze';
  status.append(link);
  const plan = stage.querySelector('.overview-plan') || document.createElement('img');
  plan.className = 'overview-plan';
  plan.alt = 'Plan zagospodarowania trzech działek';
  plan.src = link.href;
  stage.prepend(plan);
}

function connectControls(scene, camera, frame, repaint) {
  function focus(id) {
    if (!Object.prototype.hasOwnProperty.call(scene.focus, id)) return;
    Object.assign(camera, {focus: id, target: [...scene.focus[id]], zoom: 1, angle: defaultAngle, tilt: defaultTilt});
    setFraming(camera, scene);
    for (const button of controls) if (button.dataset.overviewFocus) button.setAttribute('aria-pressed', String(button.dataset.overviewFocus === id));
  }
  function action(name) {
    if (name === 'reset') focus('all');
    else if (name === 'top') {
      camera.angle = 0;
      camera.tilt = Math.PI / 2;
      setFraming(camera, scene);
    }
    else if (name === 'zoom-in' || name === 'zoom-out') camera.zoom = clamp(camera.zoom * (name === 'zoom-in' ? 1.3 : 1 / 1.3), 0.22, 16);
    repaint();
  }
  for (const button of controls) button.addEventListener('click', () => {
    if (button.dataset.overviewFocus) { focus(button.dataset.overviewFocus); repaint(); }
    else action(button.dataset.overviewAction);
  });
  connectInput(navigation(camera, frame), repaint, action);
  focus('all');
}

async function start() {
  const gl = canvas.getContext('webgl', {alpha: true, antialias: true, powerPreference: 'low-power'});
  if (!gl) throw Error('WebGL');
  const response = await fetch(stage.dataset.scene || './overview-scene.json');
  if (!response.ok) throw Error('scene');
  const scene = await response.json();
  const data = prepareGeometry(scene.meshes);
  delete scene.meshes;
  let render = makeRenderer(gl, data);
  const camera = {focus: 'all', target: [...scene.focus.all], angle: defaultAngle, tilt: defaultTilt, zoom: 1};
  const frame = () => frameFor(camera, scene);
  let pending = false;
  function repaint() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => {
      pending = false;
      if (gl.isContextLost() || !canvas.clientWidth || !canvas.clientHeight) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const width = Math.round(canvas.clientWidth * dpr), height = Math.round(canvas.clientHeight * dpr);
      if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
      render(camera, frame());
      stage.dataset.ready = 'true';
      window.renderReady = true;
      status.hidden = true;
    });
  }
  connectControls(scene, camera, frame, repaint);
  canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); showFallback(); });
  canvas.addEventListener('webglcontextrestored', () => {
    try {
      render = makeRenderer(gl, data);
      stage.querySelector('.overview-plan')?.remove();
      canvas.hidden = false;
      for (const button of controls) button.disabled = false;
      repaint();
    } catch { showFallback(); }
  });
  if ('ResizeObserver' in window) new ResizeObserver(repaint).observe(canvas);
  window.addEventListener('resize', repaint);
  repaint();
}

start().catch(showFallback);
