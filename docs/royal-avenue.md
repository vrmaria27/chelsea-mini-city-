# Royal Avenue

Royal Avenue runs from King's Road to St Leonard's Terrace, facing Burton Court's gate. Its central gravel walk now looks the way Historic England describes it: covered with gravel, lined with lime trees and enclosed within low white-painted iron railings. You can walk along it, entering at either end.

| Before | After |
|---|---|
| ![Before: miniature](royal-avenue/before-miniature.jpg) | ![After: miniature](royal-avenue/miniature.jpg) |
| ![Before: across the avenue](royal-avenue/before-across.jpg) | ![After: across the avenue](royal-avenue/across.jpg) |

![Along the gravel walk towards Burton Court](royal-avenue/walk.jpg)
![Benches between the limes](royal-avenue/benches.jpg)

## What changed

- **Gravel:** a new procedural gravel surface (`MAT.GRAVEL`) adds fine stones, scattered pebbles and a slight tonal drift, fading with distance. It's a warmer buff colour and has a granite edging. The central footpath is now part of the gravel instead of a pale ribbon.
- **Limes:** two rows of limes just inside the railings, 32 trees in all. They're taller and narrower than the street planes, with a lower clear trunk.
- **Railings:** low white-painted iron railings, about 0.95 m high, run all round the walk. They have close bars and knobbed standards, with an opening on the central path at each end marked by taller standards with ball finials.
- **Benches:** 8 green slatted benches with dark iron ends, in alternate gaps between the trees, facing the walk.
- **West side:** the avenue's west road is now a rebuilt side street (`sd-royal-ave-w` in `scripts/osm/process.mjs`). Its terraces get the same stock-brick-over-stucco Georgian façades as the east side, and its pavement is walkable. Street pavements are kept off the gravel.
- **Walking:** the gravel is public and walkable, at 0.2 m.
  - The railings block it except at the two end openings.
  - Tree trunks and benches are obstacles.
  - Street-life pedestrians use the central path and enter at the ends.

## Sources

- OpenStreetMap (© OpenStreetMap contributors, ODbL):
  - the gravel walk (way 630720415, `surface=gravel`) and its fence (way 1418120531);
  - the central footpath (way 900607449);
  - the two carriageways (ways 5319278 and 510327057) and the buildings.
- Historic England list entry 1000353, *Royal Hospital, Chelsea and Ranelagh Gardens*: the gravel, the lime trees and the low white-painted iron railings.
- Façade references: the project's existing side-street photographs C:044, C:122, C:124, C:154 and C:362 (see docs/side-streets.md).

## Stylised (not sourced)

- The number and spacing of the limes: OSM maps no trees here.
- The railing height and design.
- The openings: assumed at each end, on the central path.
- The benches and where they stand.
- The gravel colour.

## Tests

`tests/royalAvenue.test.ts` checks:
- the trees, benches, railings and both end openings are built;
- the centre of the walk is walkable at the gravel height;
- the long railings block walking, and trunks and benches are obstacles;
- both carriageways are rebuilt streets, with façades on the west terraces;
- the gravel colour carries the gravel material.

Not tested on a headset.
