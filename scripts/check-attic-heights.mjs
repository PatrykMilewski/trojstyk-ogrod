import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const read = file => readFile(new URL('../' + file, import.meta.url), 'utf8');
const data = JSON.parse(await read('trzy-domy-3d/interior-data.json'));
const moduleSource = await read('src/model/attic-heights.js');
const source = [await read('src/model/interior.js'), moduleSource, 'export {iconAtticSection};'].join('\n');
const {iconAtticPlan, iconAtticSection} = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
const section = iconAtticSection(data);
const plan = iconAtticPlan(data, section);

test('A06 D02 lowers only the living room by the additional insulation normal to the slope', () => {
  for (const x of [.5, 2.4, 4.25, 6.7, 7.99]) {
    const height = section.ceiling(x, 2);
    assert(Math.abs(height - section.ceiling(x, 14) - .15 * Math.SQRT2) < 1e-8);
  }
  assert.equal(section.ceiling(4.25, 10.31), section.ceiling(4.25, 2));
  assert.equal(section.ceiling(8.05, 11), section.ceiling(9.05, 11));
});

test('both gables show the finished knee wall and include the exact contour in the higher band', () => {
  for (const [inset, cm, zone] of [[0, 78, 0], [.61, 139, 0], [.62, 140, 1], [1.41, 219, 1], [1.42, 220, 2]]) {
    for (const [x, y] of [[.5 + inset, 1], [12, 4.71 + inset], [12, 12.21 - inset]]) {
      const reading = plan.point(x, y);
      assert.deepEqual([reading.cm, reading.zone, reading.flat], [cm, zone, false]);
    }
  }
});

test('the crossing, lowered corridor and flat room panels use their own ceiling heights', () => {
  for (const [x, y, id, cm, flat] of [
    [4.25, 2, '1.1', 453, false], [3, 5, '1.2', 266, true], [5.4, 6, '1.4', 262, true],
    [7.6, 8.46, '1.4', 453, false], [7, 7.6, '1.5', 266, true], [10, 7.7, '1.6', 266, true],
    [12, 7.7, '1.7', 266, true], [13, 9.46, '1.8', 353, false],
  ]) {
    const reading = plan.point(x, y);
    assert.deepEqual([reading.room.id, reading.cm, reading.flat], [id, cm, flat]);
  }
  for (const [x, y] of [[9, 10], [4, 11], [4.85, 7], [8.6, 4], [12, 2]]) {
    assert.equal(plan.point(x, y), null);
  }
});

test('every centimetre of the drawn floor agrees with the 3D ceiling, including both L-shaped rooms', () => {
  let area = 0;
  for (const {l, r, f, b, zone, flat} of plan.tiles) {
    area += (r - l) * (b - f);
    for (let i = l; i < r; i++) {
      for (let j = f; j < b; j++) {
        const x = (i + .5) / 100, y = (j + .5) / 100;
        const z = section.ceiling(x, y), h = z - data.levels.upper;
        if ((h < 1.4 ? 0 : h < 2.2 ? 1 : 2) !== zone || (z < section.roof(x, y)) !== flat) {
          assert.fail(`wrong ceiling at ${x}, ${y}`);
        }
      }
    }
  }
  for (const room of plan.rooms) {
    const twiceArea = room.outline.reduce((sum, [x, y], i, ring) => {
      const [u, v] = ring[(i + 1) % ring.length];
      return sum + x * v - y * u;
    }, 0);
    area -= Math.round(Math.abs(twiceArea) * 5000);
  }
  assert.equal(area, 0);
});
