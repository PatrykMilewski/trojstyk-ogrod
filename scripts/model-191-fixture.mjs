import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

export const read = path => readFile(new URL(path, import.meta.url), 'utf8');
export const load = source => import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
export const html = await read('../trzy-domy-3d/standalone.html');

export function section(start, end) {
  const first = html.indexOf(start);
  const last = html.indexOf(end, first + start.length);
  assert.ok(first >= 0 && last > first, 'Missing published viewer section: ' + start);
  return html.slice(first, last);
}

const importMarker = '<script type="importmap">';
const imports = JSON.parse(section(importMarker, '</script>').slice(importMarker.length)).imports;
const threeSource = Buffer.from(imports.three.split(',')[1], 'base64').toString('utf8');
export const THREE = await load(threeSource.replaceAll("'three/core'", JSON.stringify(imports['three/core'])));
const marker = 'const [source,garden,house,neighbors]=';
export const [source, garden, house, neighbors] = JSON.parse(section(marker, ';\nconst landscaping=').slice(marker.length));
