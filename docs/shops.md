# Shop names

Every named shop, café, restaurant, pub, bank and pharmacy that OpenStreetMap records within the map is lettered on its shop front: 215 of 221. Names are in plain painted lettering (sans-serif, or serif for restaurants, cafés, pubs, jewellers and similar), not the shops' logos or house typefaces.

![King's Road](shops/boots.jpg)
![Rixo on King's Road](shops/rixo.jpg)
![Pavilion Road](shops/pavilion-bread.jpg)
![Duke of York Square](shops/polpo.jpg)

## How names are placed

1. **On modelled fascias (188):** on the rebuilt streets (King's Road, Sloane Street, Lower Sloane Street and the side streets) and Duke of York Square, each shop unit records its fascia as it is built. A shop goes on the nearest fascia of the building OpenStreetMap places it in, with one name per fascia. Colours follow the fascia: cream or gilt lettering on dark fascias, near-black on light ones. Fascias with no mapped shop stay blank.
2. **On fascia boards (27):** shops in buildings without a modelled shopfront (the plainer back streets, a few Duke of York Square units) get a painted board on the building's street-facing wall, above the ground floor, centred on the shop's mapped position.
3. **Not shown (6):** names already lettered by a landmark model (Côte, Colbert, Lloyds Bank, Vardo, the Saatchi Gallery's brasserie), plus Sloane Square station's ticket office.

### Duke of York Square

Each shop is lettered on its own unit, in the style of its building:
- **The main retail block** (A.P.C., Aesop, Space NK, COS, Taschen…): dark lettering in the white stone frieze above each window.
- **Queripel House's restaurant arches** (Polpo, Manicomio, Richard Ward): gilt lettering across the glass below the fanlight.
- **The converted barrack ranges and pavilions on the lanes** (Joseph, Sunspel, Monica Vinader, Free People, OSKA, Dermalogica…): black fascias above the glazing.
- **The Chelsea Grocer:** dark lettering on the stone band.

The precinct's pedestrian lanes between the shop ranges (OSM highway=pedestrian, "Duke of York Square") are now walkable at street level, so every front can be visited.

## Accuracy

- **Source:** OpenStreetMap (© OpenStreetMap contributors, ODbL), retrieved 9 November 2026 (`npm run import:map` re-reads the downloaded data). It is volunteer-edited, and shops open, close and move, so some names may be out of date. Correct them in OpenStreetMap and re-import, and the signs follow.
- **Position:** about 15 entries have no street number, and where a shop's point sits deep in a building it goes on that building's nearest fascia, which may be a unit or two off.
- **Signage:** the lettering is plain, not each shop's real signage.

## Technical

- Signs are drawn in one texture atlas, packed several to a row (2048 px wide, at most 4096 px tall) and one draw call.
- `tests/shopSigns.test.ts` checks:
  - at least 95% of shops are lettered;
  - there is one name per fascia;
  - repeated builds don't duplicate fascias;
  - names sit on their own building;
  - known examples (Boots, Rixo, Bread Ahead) are where they should be.

## All shops

### King's Road (63)

| No. | Name | Type | Shown |
|---|---|---|---|
| 9 | NU | clothes | fascia |
| 11 | Shackleton | clothes | fascia |
| 13 | Rigby & Peller | clothes | board |
| 15 | Slowear | clothes | fascia |
| 17 | Wolford | clothes | fascia |
| 19-21 | Massimo Dutti | clothes | fascia |
| 23 | Vilebrequin | clothes | fascia |
| 25 | Penhaligon’s | perfumery | fascia |
| 27 | NARS | cosmetics | fascia |
| 29 | Eric Bompard | clothes | fascia |
| 31 | Castore | clothes | fascia |
| 33-33A | Lloyds Bank | bank | not shown |
| 33F | Shiro | cosmetics | fascia |
| 33G | Geox | shoes | fascia |
| 33H | Ixchel London | restaurant | fascia |
| 33 | Nike | clothes | fascia |
| 33d | Yamamay | clothes | fascia |
| 33 | Brandy & Melville | clothes | fascia |
| 34 | Trotters Childrenswear | clothes | fascia |
| 35-37 | Pret A Manger | fast food | fascia |
| 35/47 | Reiss | clothes | fascia |
| 36 | The Kooples | clothes | fascia |
| 38-42 | Lululemon | clothes | fascia |
| 43 | Vision Express | optician | fascia |
| 45 | itsu | fast food | fascia |
| 49 | McDonald's | fast food | fascia |
| 52 | Caffè Concerto | restaurant | fascia |
| 53 | Cop It | clothes | fascia |
| 54 | Kiehl's | cosmetics | fascia |
| 55 | London Ski Co | sports | fascia |
| 56 | Intimissimi | clothes | fascia |
| 58 | Office | shoes | fascia |
| 60-62 | Boots | pharmacy | fascia |
| 63 | Muse | clothes | fascia |
| 64 | Russell & Bromley | shoes | fascia |
| 65 | Lulu Sophia | clothes | fascia |
| 67a | Amorino | ice cream | fascia |
| 68 | Calvin Klein | clothes | fascia |
| 69 | Knoops | chocolate | fascia |
| 71 | Venchi Chocolate and Gelato | chocolate | fascia |
| 72 | & Other Stories | clothes | fascia |
| 73 | Holland & Barrett | health food | fascia |
| 74 | Moscot | optician | fascia |
| 77/79 | EE | mobile phone | fascia |
| 77 | Benihana | restaurant | fascia |
| 83 | Revital | health food | board |
| 85 | Marks & Spencer | department store | board |
| 88 | Sunglass Hut | optician | fascia |
| 96 | T2 | tea | fascia |
| 110-112 | Peloton | sports | fascia |
| 120 | Whole Foods Market | supermarket | fascia |
| 124a | Scribbler | gift | board |
| 124b | Ryman | stationery | fascia |
| 124c | Sassoon Hair Salon | hairdresser | fascia |
| 124 | Smiggle | stationery | fascia |
| 128 | Calzedonia | clothes | fascia |
| 130 | American Dry Cleaning Company | dry cleaning | fascia |
| 132 | Les Néréides | jewelry | fascia |
| 134 | Paul | bakery | fascia |
| 136 | Ted's Grooming Room | hairdresser | fascia |
| 138A | Joe & The Juice | cafe | fascia |
| 140-144 | Brandy Melville | clothes | fascia |
| 146 | O2 | mobile phone | fascia |

### Duke of York Square (32)

| No. | Name | Type | Shown |
|---|---|---|---|
| 2-5 | The Chelsea Grocer | supermarket | fascia |
| 9 | Vardo | restaurant | not shown |
| 9 | Jigsaw | clothes | board |
| 11-13 | De Fursac | clothes | fascia |
| 12 | Taschen | books | fascia |
| 14,17 | AllSaints | clothes | fascia |
| 15 | Bluemint | clothes | fascia |
| 18-21 | Vuori | clothes | fascia |
| 19 | COS | clothes | fascia |
| 20 | A.P.C. | clothes | fascia |
| 22 | Aesop | cosmetics | fascia |
| 27 | Space NK | cosmetics | fascia |
| 31 | Trilogy | clothes | fascia |
| 33 | OSKA | clothes | fascia |
| 34 | Dubarry of Ireland | clothes | fascia |
| 37 | Dermalogica | cosmetics | fascia |
| 38-39 | Free People | clothes | fascia |
| 40 | Hayley Menzies | clothes | fascia |
| 41 | Miista | shoes | fascia |
| 45 | Jacques Flowers | florist | fascia |
| 50 | Franchetti Bond | clothes | fascia |
| 52 | Ortigia Sicilia | cosmetics | fascia |
| 53 | Comptoir Libanais | restaurant | fascia |
| 55 | The Black Penny | cafe | fascia |
| 71-72 | Monica Vinader | jewelry | fascia |
| 73 | Sunspel | clothes | fascia |
| 76 | Joseph | clothes | fascia |
| 81 | Polpo | restaurant | fascia |
| 82 | Richard Ward | hairdresser | fascia |
| 83-85 | Manicomio | restaurant | fascia |
| 90 | Saatchi Gallery Bar & Brasserie | restaurant | not shown |
|  | Zara | clothes | board |

### Pavilion Road (23)

| No. | Name | Type | Shown |
|---|---|---|---|
| 160 | Papersmiths | stationery | fascia |
| 164 | Hans' Bar & Grill | restaurant | fascia |
| 166 | Parlour by the Ice Cream Union | ice cream | fascia |
| 166a | Pavilion Barbers | hairdresser | fascia |
| 168a | Hicks of Chelsea | dry cleaning | fascia |
| 170 | Papersmiths | stationery | fascia |
| 174 | The Chelsea General Store | convenience | fascia |
| 174 | The Sea, The Sea | seafood | fascia |
| 184 | The Little White Company | baby goods | fascia |
| 186 | Salon Sloane | hairdresser | fascia |
| 188 | Moyses Stevens | florist | fascia |
| 190 | David Mellor | houseware | fascia |
| 192 | Cosmetics A La Carte | cosmetics | fascia |
| 237 | Granger & Co. Chelsea | restaurant | fascia |
| 243 | Wulf & Lamb | restaurant | fascia |
| 245 | Natoora | greengrocer | fascia |
| 247 | Provenance | butcher | fascia |
| 249 | Bread Ahead | bakery | fascia |
| 251 | London Cheesemongers | cheese | fascia |
| 253 | The Roasting Party | cafe | fascia |
| 255 | Pavilion Wine | wine | fascia |
| 257 | Heidi Klein | clothes | fascia |
| 261 | Ottolenghi | cafe | board |

### Sloane Street (17)

| No. | Name | Type | Shown |
|---|---|---|---|
| 129 | Escada | clothes | fascia |
| 134 | Saloni | clothes | fascia |
| 147 | Cassandra Goad | jewelry | fascia |
| 148 | Bee Goddess | jewelry | fascia |
| 149b | Andrews Pharmacy | pharmacy | fascia |
| 149 | Pickett | fashion accessories | fascia |
| 149a | Piccolo Bar | fast food | fascia |
| 149e | American Dry Cleaning Company | dry cleaning | fascia |
| 149 | Laurence Coste | jewelry | board |
| 150 | Jo Malone | perfumery | fascia |
| 151 | Oliver Peoples | optician | fascia |
| 152-153 | Chloé | clothes | fascia |
| 157-158 | Anya Hindmarch | leather | fascia |
| 159 | Brunello Cucinelli | clothes | fascia |
| 160 | Corneliani | clothes | fascia |
| 161 | Paule Ka | clothes | fascia |
| 162B | The Sloane Street Deli | deli | board |

### Lower Sloane Street (16)

| No. | Name | Type | Shown |
|---|---|---|---|
| 60 | Daniel Hunt Fine Art | art | fascia |
| 61-63 | Carrafini | restaurant | fascia |
| 65 | Chucs Cafe Chelsea | cafe | fascia |
| 66 | The Chelsea Cake Shop | bakery | fascia |
| 69 | Sloane Tailors | tailor | fascia |
| 71 | Sloane Cleaners | dry cleaning | fascia |
| 73 | Sloane Food & Wine | convenience | fascia |
| 75-77 | Oliver Brown | clothes | fascia |
| 79 | Great India | restaurant | fascia |
| 83 | Buckleigh Of London | tailor | fascia |
| 85 | BLANC Chelsea | dry cleaning | fascia |
| 89 | L'Artisan Du Chocolat | chocolate | fascia |
| 90-92 | Rose & Crown | pub | fascia |
| 91 | Bentleys | antiques | fascia |
| 93 | Kat Coffee | cafe | fascia |
| 97 | Hemisphere Gallery | antiques | fascia |

### (no street in OSM) (15)

| No. | Name | Type | Shown |
|---|---|---|---|
|  | Vita cafe | cafe | fascia |
|  | Rixo | clothes | fascia |
|  | HSBC UK | bank | fascia |
|  | NatWest | bank | board |
|  | Beeboon | clothes | fascia |
|  | Bagista | fashion accessories | board |
|  | Chloé's Nail Spa | beauty | board |
|  | YMCA | charity | board |
|  | Cool Creative Chelsea | hairdresser | fascia |
|  | Rag & Bone | clothes | board |
|  | Dexters | kiosk | board |
|  | Knight Franck | florist | fascia |
|  | Buns From Home | pastry | board |
|  | Ticket Office | ticket | not shown |
|  | Kings Walk Shopping Mall | mall | board |

### King’s Road (15)

| No. | Name | Type | Shown |
|---|---|---|---|
| 51 | Timpson | shoe repair | fascia |
| 57 | Superga | shoes | fascia |
| 59 | Granado | perfumery | fascia |
| 67 | Freddy Pantroom | clothes | fascia |
| 80 | Three. | mobile phone | fascia |
| 82 | Coffee by Real Eating Co | cafe | fascia |
| 84-86 | Hobbs | clothes | fascia |
| 90 | Gerard Darel | clothes | fascia |
| 92 | Bimba y Lola | clothes | fascia |
| 94 | Rixo | clothes | fascia |
| 98 | Kujten | clothes | fascia |
| 100 | Vodafone | mobile phone | fascia |
| 102 | Twinset | clothes | fascia |
| 104 | Liu Jo | clothes | fascia |
| 106-108 | Petit Bateau | clothes | fascia |

### Sloane Square (12)

| No. | Name | Type | Shown |
|---|---|---|---|
| 1 | Michael Charalambous | hairdresser | board |
| 7-12 | Côte Brasserie | restaurant | not shown |
| 7 | The Botanist | restaurant | board |
| 27a | Essentiel Antwerp | clothes | fascia |
| 28 | BOGGI Milano | clothes | fascia |
| 30 | Barclays | bank | fascia |
| 33 | Polo Ralph Lauren | clothes | fascia |
| 49 | Toni & Guy | hairdresser | fascia |
| 50-52 | Colbert | restaurant | not shown |
| 53 | Really Wild | clothes | fascia |
| 54 | Tom Davies | optician | fascia |
|  | Peter Jones | department store | board |

### Symons Street (5)

| No. | Name | Type | Shown |
|---|---|---|---|
| 2 | Kate Spade New York | clothes | fascia |
| 4 | The White Company | department store | fascia |
| 6-8 | Brora | clothes | fascia |
| 10 | Poetry | clothes | fascia |
| 12 | Kiki McDonough | jewelry | fascia |

### Pimlico Road (4)

| No. | Name | Type | Shown |
|---|---|---|---|
| 74 | Anthony Outred | antiques | fascia |
| 88 | 88 Gallery | art | fascia |
| 90-92 | Portuondo | art | fascia |
| 94 | Pullman Editions | art | fascia |

### Smith Street (3)

| No. | Name | Type | Shown |
|---|---|---|---|
| 23 | The Phoenix | pub | fascia |
| 23a | Williams & Rice | hairdresser | fascia |
| 23a | Amela | beauty | fascia |

### Blacklands Terrace (2)

| No. | Name | Type | Shown |
|---|---|---|---|
| 8-9 | The Five Fields | restaurant | fascia |
| 10-12 | John Sandoe Ltd | books | fascia |

### Cadogan Gardens (2)

| No. | Name | Type | Shown |
|---|---|---|---|
| 39 | Comptoir Poilâne | fast food | board |
| 41 | Annoushka | jewelry | fascia |

### Bourne Street (2)

| No. | Name | Type | Shown |
|---|---|---|---|
| 84 | Hilary Batstone | antiques | fascia |
| 85 | Sophie Marks Hair & Beauty | hairdresser | fascia |

### Sloane Avenue (1)

| No. | Name | Type | Shown |
|---|---|---|---|
|  | Chelsea Workshops | car repair | board |

### Wilbraham Place (1)

| No. | Name | Type | Shown |
|---|---|---|---|
| 1 | Kahani | restaurant | fascia |

### Kingswalk (1)

| No. | Name | Type | Shown |
|---|---|---|---|
| unit G2 | Chelsea Phone Doctor | mobile phone | fascia |

### Cadogan Street (1)

| No. | Name | Type | Shown |
|---|---|---|---|
| 3 | Cadogan Salon | hairdresser | board |

### Bray Place (1)

| No. | Name | Type | Shown |
|---|---|---|---|
| 3 | GA Chelsea | hairdresser | board |

### Ellis Street (1)

| No. | Name | Type | Shown |
|---|---|---|---|
| 3 | Raw Press | cafe | board |

### Holbein Place (1)

| No. | Name | Type | Shown |
|---|---|---|---|
| 16 | Bennison Fabrics | fabric | board |

### Eaton Terrace (1)

| No. | Name | Type | Shown |
|---|---|---|---|
| 22-24 | The Antelope | pub | board |

### Lincoln Street (1)

| No. | Name | Type | Shown |
|---|---|---|---|
| 10 | Kutir | restaurant | fascia |

### Tryon Street (1)

| No. | Name | Type | Shown |
|---|---|---|---|
| 25-27 | The Chalk Freehouse | pub | fascia |
