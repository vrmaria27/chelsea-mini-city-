# Greenery across the map

Every tree on the map now uses the same branch-and-leaf-card trees as King's Road and Sloane Square. The old cone-shaped decorative trees are gone.

![The whole map](greenery/overview.jpg)
![Burton Court's mapped trees](greenery/burton-court-trees.jpg)

## Where the trees come from

1. **Mapped trees (OpenStreetMap natural=tree nodes)**
   - King's Road, the rebuilt streets, Sloane Square and Duke of York Square already planted their own (71).
   - The pipeline now exports the rest as `trees` in the map data (88).
   - The 23 inside Burton Court are planted by its model. This replaces the stylised ring added earlier and puts the double row across the middle of the field and the rows along its edges where they really are.
   - The other 64 stand at their mapped positions: Sloane Avenue, Elystan Place, D'Oyley Street, Royal Hospital Road, courtyards and a small green.
   - One is skipped because it falls inside a building footprint.
2. **Garden planting (stylised)**
   - Communal gardens and greens with few or no mapped trees get 154 trees, laid out the way London garden squares are planted: a ring about 13 m apart inside the railings around an open lawn, one to four trees in small gardens, or a row about 9 m apart along a long, narrow garden such as Wellington Square.
   - Examples include Markham Square Gardens, Sloane Gardens, Cadogan Gardens and Wellington Square.
   - Open sports grounds keep their open grass: the Duke of York's HQ field and Burton Court's pitches.

OSM gives no species for these trees, so crown forms are a stylised mix:
- about half mature London plane;
- about a quarter tall, narrow lime-like trees;
- the rest small ornamental trees.

Trees close to buildings are scaled down so they don't swallow façades.

## Cost

- Garden and back-street trees use a leaner build than the close-up street trees (no fine twigs, one leaf card per tip): about 740 triangles each instead of 1,500.
- Burton Court and Royal Avenue keep full detail.
- Draw calls are unchanged.
- In the desktop software renderer (SwiftShader, so these say nothing about Quest frame rates), street views draw about 125k more triangles.
- Frame times are 0–15% higher; for example, King's Road went from 467 to 533 ms per frame under software rendering.
- *Low detail* switches every tree to the cheap clump form.
- **Check on the headset:** frame rate on King's Road and Sloane Square, with *Low detail* off and on.

## Tests

`tests/greenery.test.ts` checks:
- the loose OSM trees are exported and planted at their positions;
- no old-style tree calls remain;
- garden trees stand inside greens, outside buildings and off the open playing fields;
- the named garden squares are planted.
