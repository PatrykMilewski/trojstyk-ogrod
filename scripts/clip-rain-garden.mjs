import { readFileSync } from 'node:fs';
import clipping from 'polygon-clipping';
import { binShelterSite } from '../src/model/bin-shelter-site.js';
import { rainGardenFootprint193, rainGardenSpillFootprint193 } from '../src/model/rain-services.js';
import { iconPlanPoint } from '../src/model/roof-windows.js';

const { house, surfaces, beds } = JSON.parse(readFileSync(0, 'utf8'));
const basin = clipping.union(...[rainGardenFootprint193, rainGardenSpillFootprint193]
  .map(footprint => [footprint(house, iconPlanPoint).ring]));

const shelter = binShelterSite(surfaces.find(item => item.id === 'street-walk-193'));
const plantedAreaCuts = clipping.union(basin, ...shelter.exclusions.map(area => [area.ring]));

// Clip partial overlaps at build time, leaving the surveyed outlines intact in the editor.
function cutSurfaces(items, isBed = false) {
  const changes = {};
  for (const [index, item] of items.entries()) {
    const polygon = [item.ring, ...(item.holes ?? [])];
    const cuts = isBed || ['planting', 'lawn'].includes(item.kind) ? plantedAreaCuts : basin;
    if (clipping.intersection(polygon, cuts).length) {
      changes[index] = clipping.difference(polygon, cuts).map(([ring, ...holes]) => ({ring, holes}));
    }
  }
  return changes;
}

process.stdout.write(JSON.stringify({rings: basin.map(polygon => polygon[0]), surfaces: cutSurfaces(surfaces), beds: cutSurfaces(beds, true)}));
