# Street life: traffic, pedestrians and pets

Chelsea Explorer's streets now have moving traffic and people. Cars drive on the left along the mapped roads. Pedestrians walk the pavements, footpaths and squares, and some walk dogs or have children with them. The **Street life** setting turns it on or off (Settings on desktop, the *Light & settings* tab in VR). It is on by default, and *Low detail* halves the numbers.

![King's Road with traffic](street-life/kings-road.jpg)

## What is in it

- **Cars (72):** three original, generic designs, built procedurally. None uses a brand logo or copies a production car's exact design.
  - A London black cab: tall upright cabin with a high domed roof, a long rounded bonnet between swelling front wings, big round headlamps in chrome rings, an upright chrome grille, chrome bumpers, separate front and rear doors with chrome handles, a white front and yellow rear number plate, and the amber TAXI roof sign with the word lettered on it. Nine in ten are black; the rest are silver, maroon or dark blue. It's generic: no maker's badge and not a copy of one production model.
  - A rear-engined sports coupé: fastback roof and rounded front wings.
  - A small retro hatchback with a contrasting white roof.
- **Pedestrians (130):** adults, people in dresses, seniors with walking sticks and children. Skin tones, hair (including grey) and clothes vary. Each walks at its own pace and stride, and some pause along the way.
- **Pets (30):** large and small dogs with wagging tails. Each walks beside its owner, as children do with their adult.
- **Busier places:** people are about four times as likely to start around Sloane Square, Duke of York Square and King's Road. When you explore at street level, people and cars far from you are moved closer, so the streets around you stay lively.
- **Behaviour:**
  - Cars follow and brake for the car ahead, for pedestrians and for you if you stand in the road.
  - At junctions cars choose a new road, preferring main roads, and turn with a smooth curve.
  - Cars that leave the map come back at another edge.
  - Pedestrians keep left where the pavement allows. They turn back at dead ends and cross between pavements at short connections.

![Pedestrians, dogs and car models](street-life/people.jpg)

In the miniature, the traffic and people are visible on the tabletop model.

![Street life seen from Sloane Square](street-life/sloane-square.jpg)

## How it is built

- `src/life/models.ts` holds the procedural models: low-polygon cars, people and dogs, each with 100–1,200 triangles (the cab is the most detailed).
- `src/life/sim.ts` holds the simulation.
  - It turns the map's roads into left-hand lanes and the pavements, footways and squares into walks.
  - On the rebuilt King's Road and Sloane Street corridors, lanes are snapped onto the modelled carriageway so cars do not disappear into the raised pavement.
  - The simulation is deterministic for a given seed and independent of rendering.
- Rendering is instanced: one draw call per model, nine in all.
  - Colours, skin tones, hair colours and the leg and arm swing are per-instance data in the vertex shader.
  - The CPU builds no per-frame geometry.

## Measurements (software rendering, not a headset)

These figures come from the automated desktop harness on SwiftShader (CPU rendering, 1400×900). They compare relative cost only and say nothing about Quest frame rates.

| View | Life off | Life on |
|---|---|---|
| Venus Fountain | 350 ms, 37 calls, 280k tris | 350 ms, 46 calls, 336k tris |
| Peter Jones | 400 ms, 72 calls, 403k tris | 417 ms, 81 calls, 459k tris |
| Duke of York Square | 317 ms, 48 calls, 288k tris | 317 ms, 57 calls, 344k tris |
| King's Road | 467 ms, 87 calls, 410k tris | 467 ms, 96 calls, 466k tris |

A simulation step takes about 0.33 ms of CPU time.

## Tests

`tests/life.test.ts` checks:

- cars stay on roads and keep left;
- people stay on walkable ground and almost never enter buildings;
- pets and children stay beside their adult;
- on the rebuilt streets, cars stay out of raised pavements (fewer than 2% of sampled positions, mostly where a curve cuts a kerb corner);
- cars stop for a visitor standing in the road;
- the streets stay lively around the visitor;
- busy places attract people;
- the output is deterministic, density halves the counts, and the models are well formed.

## Limitations

- Cars don't obey traffic lights or pedestrian crossings. At junctions they can briefly pass through each other, and a turn can clip a kerb corner.
- Pedestrians don't avoid each other and don't use crossings.
- Dogs have no leashes. Nobody gets into or out of a car, and nothing parks.
- Car and person shapes are deliberately simple, to keep within a standalone-headset budget.
- Not tested on a Quest headset. Checks needed there:
  - comfort with moving traffic close to you in VR;
  - frame rate on King's Road and Sloane Square with Street life on and off;
  - the toggle in the *Light & settings* tab.
