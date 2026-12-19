# Burton Court

Burton Court is the Royal Hospital's private, members-only playing field. It lies between St Leonard's Terrace, Franklins Row and Royal Hospital Road, and Royal Avenue leads to its gate from King's Road. You see it in the miniature, and at street level over its railings from Franklins Row and from the south end of Royal Avenue. Like the real field, it is gated and you cannot walk on it.

| Before | After |
|---|---|
| ![Before: miniature](burton-court/before-mini-bc.jpg) | ![After: miniature](burton-court/overview.jpg) |
| ![Before: Franklins Row](burton-court/before-fr-c.jpg) | ![After: Franklins Row](burton-court/franklins-row.jpg) |

![Through the railings from Franklins Row](burton-court/railings.jpg)
![The Royal Avenue gate between the lodges](burton-court/royal-avenue-gate.jpg)
![The cricket square, sight screen and pavilion](burton-court/cricket.jpg)

## What changed

- **Grass:** a new procedural grass surface (`MAT.GRASS`) adds mowing patchiness, clumps, blade speckle and faint dry patches without a texture. The fine detail fades with distance so the miniature doesn't shimmer. Every lawn on the map now uses it, in a deeper, more natural green. Burton Court itself is cut into 7 m mowing stripes along the pitches.
- **Cricket square:** sits within OpenStreetMap's cricket pitch (way 37767748). It has eight strips; the match strip has bowling, popping and return creases and stumps. Around it are a white boundary rope and a sight screen at the end that fits inside the court.
- **Tennis:** the three OSM tennis courts (ways 5318791, 1341923775, 1341923776) get a green surface with regulation white lines, nets and posts. They sit on a red-brown surround inside the fenced enclosure (way 1341923777), with a dark green fence.
- **Trees:** 30 mature London planes around the edge, inside the railings, using the same plane-tree generator as King's Road. They keep clear of the courts, the cricket boundary, the buildings, the gate and Franklins Row's own street trees. The old scattered low-poly trees in the middle of the field are gone.
- **Railings:** 438 m of black iron railings on a low stone plinth, with pine-cone finials on the standards. The listed railings to the south are described as plain iron railings with pine-cone finials. At Royal Avenue there's a gate: stone piers with ball caps and a pair of arched iron gates between the two lodges.
- **Streets:**
  - St Leonard's Terrace and Royal Hospital Road get a kerbed pavement with a granite kerb on the field side, plus Victorian-style lamps.
  - Franklins Row keeps the pavement its rebuilt street already had.
- **Buildings:**
  - The two Royal Avenue lodges (ways 901262112, 901262113) are now single-storey brick lodges with sash windows, a stone parapet and a chimney, instead of blank boxes.
  - The larger single-storey building beside the cricket pitch (way 901262119) is modelled as a traditional pavilion: white weatherboarding, a veranda facing the square, and a clock cupola with a weather vane.

## Sources

- OpenStreetMap (© OpenStreetMap contributors, ODbL): every outline above, the pitch sports and the lodges.
- Historic England list entry 1000353, *Royal Hospital, Chelsea and Ranelagh Gardens*: Burton's Court and its setting.
- RBKC listed buildings, *Railings to south of Burton's Court* (57/31, Grade II): "plain iron railings with pine cone finials".
- Royal Hospital Chelsea, *Cricket matches*: a gated, members-only green space with a cricket pitch and pavilion.
- The Chelsea Society, *Cricket Pavilion at Burton Court*: a traditional English cricket pavilion.

## Stylised (not sourced)

- Tree positions and species: OSM maps no individual trees here, so these are planes in a ring.
- The cricket square's size, strip layout and boundary.
- The tennis surface colours.
- Railing height and plinth.
- Pavement widths and lamp positions.
- The lodges' elevations.
- Which building is the pavilion: an assumption, the larger one beside the cricket pitch.
- The pavilion's design, and the field showing its summer cricket layout rather than winter football markings.

## Cost

- About 20,400 triangles in the static map mesh (no extra draw calls).
- 30 trees in the shared tree layers.
- One shader branch for the grass, skipped at low quality.
- Not measured on a headset.

## Tests

`tests/burtonCourt.test.ts` checks:
- the cricket square, three courts, the gate and more than 300 m of railings are built, within the triangle budget;
- every tree is inside the court, off the tennis courts, out of buildings and at least 9.4 m from its neighbours;
- the grass colours carry the grass material;
- the field stays non-walkable.
