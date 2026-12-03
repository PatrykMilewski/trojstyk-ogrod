import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';

const root = new URL('../trzy-domy-3d/', import.meta.url);
const read = file => readFileSync(new URL(file, root));
const html = read('lekki.html').toString();

test('the lightweight 3D view stays within the mobile download and triangle budgets', () => {
  const bundle = ['lekki.html', 'overview.js', 'overview.css', 'overview-scene.json'];
  const bytes = bundle.reduce((sum, file) => sum + gzipSync(read(file)).length, 0);
  assert.ok(bytes < 128 * 1024, `Compressed mobile view: ${bytes} bytes`);
  const scene = JSON.parse(read('overview-scene.json'));
  const triangles = scene.meshes.reduce((sum, mesh) => sum + mesh.indices.length / 3, 0);
  assert.ok(triangles > 0 && triangles < 20000, `Overview triangles: ${triangles}`);
  for (const id of ['190', '191', '193', 'garden', 'all']) {
    assert.equal(scene.focus[id].length, 3);
    assert.ok(scene.focus[id].every(Number.isFinite));
  }
});

test('the lightweight URL opens the overview and existing 3D links preserve their view', () => {
  const script = html.match(/<script>([\s\S]+?)<\/script>/)[1];
  for (const [location, expected] of [
    [{search: '', hash: ''}, undefined],
    [{search: '?utm_source=test', hash: ''}, undefined],
    [{search: '', hash: '#wiata'}, './full.html#wiata'],
    [{search: '?cam=191-front&design191=stodola', hash: ''}, './full.html?cam=191-front&design191=stodola'],
    [{search: '?walk=1', hash: ''}, './full.html?walk=1'],
    [{protocol: 'file:', search: '', hash: ''}, './full.html'],
  ]) {
    let destination;
    runInNewContext(script, {
      URLSearchParams, window: {addEventListener() {}},
      location: {protocol: 'https:', ...location, replace(url) { destination = url; }},
    });
    assert.equal(destination, expected);
  }
});

test('the default and full URLs serve the same streamed detailed model', () => {
  const full = read('full.html').toString();
  assert.equal(read('index.html').toString(), full);
  const revision = createHash('sha256').update(read('full-scene.js')).digest('hex').slice(0, 12);
  assert.ok(full.includes(`<script type="module" src="./full-scene.js?v=${revision}"></script>`));
  assert.match(full, /\.\/lekki\.html/);
  assert.match(full, /\.\/standalone\.html/);
  assert.ok(Buffer.byteLength(full) < 64 * 1024);
});
