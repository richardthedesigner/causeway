# Glasgow (WIN-09)

Richard, 2026-12-14: "build build build". Glasgow was his first choice after the pilot cities (D-072). The north star says depth before breadth (D-092), so Glasgow is built to Edinburgh's bar and ships behind a preview flag. It goes in the city picker for everyone only when WIN-02's testers show the depth holds, and Richard says yes.

## The area

`glasgow-central` in `scripts/areas.ts`: about 5.3 km by 3.7 km. The city centre and Merchant City; west through Finnieston to Kelvingrove, the University and the Riverside Museum; east to the Cathedral and Glasgow Green; south over the Clyde to the Gorbals. It holds the hills that make Glasgow hard on wheels: High Street, Gilmorehill and Garnethill.

## The data bar: Glasgow against Edinburgh

| Layer | Edinburgh | Glasgow | Same bar? |
|---|---|---|---|
| Streets, kerbs, crossings, steps, entrances | OSM, BBBike extract | OSM, BBBike Glasgow extract | Yes, if OSM is as well mapped. The build report counts kerbs and crossings with heights to check |
| Slopes | LiDAR for Scotland Phase 5, 50 cm | Phase 5, 50 cm (checked on the bucket: NS56 and NS66 quadrants) | Yes |
| Search | OSM and Overture | The same | Yes |
| Buses | BODS GTFS, Scotland | The same feed | Yes |
| Road works, cafés, events on pavements | Scottish Road Works Register | The same register, Glasgow City Council's rows | Yes |
| Road noise | Noise Mapping Scotland | The same maps (Glasgow agglomeration) | Yes |
| Park gates, OSM notes, Toilet Map, OpenBenches, USRNs | Yes | The same scripts | Yes |
| Council pavement surfaces, widths and gritting | City of Edinburgh Council, OGL | None open. Glasgow's kerbs, ramps and gritting wait on the council licence (DATA-13) | **No** |
| River level | SEPA, Water of Leith | Not built. The Clyde barely touches walking routes in the area | Not needed yet |
| Subway | Not applicable | Glasgow Subway stations not joined to the graph | **No**: a later row |
| Base map | Protomaps | Protomaps | Yes |

So Glasgow starts below Edinburgh on two counts: no council pavement layer, and no Subway. Both are rows on the roadmap.

## Steps

1. Done: area, scripts and a `build-city` workflow, because the session container can't reach OSM, BODS or Protomaps (PR #137).
2. Done: the workflow built Glasgow's data (PR #139, folded into #138). All 124 terrain chunks from Phase 5.
3. Done: Glasgow in the app behind `?preview`, in the speed budget and the proof (PR #138).
4. Done: Glasgow in the weekly data refresh.
5. Open it to everyone (WIN-11), after WIN-02 and Richard's yes.

## What the build found (2026-12-14)

| | Edinburgh | Glasgow |
|---|---|---|
| Walking network | 1,084 km | 703 km |
| Slope known (share of length) | 89% | 92% |
| Surface known | 77% | 59% |
| Lighting known | 55% | 32% |
| Kerb nodes | 1,076 | 531 |
| Addresses in search | 50,746 | 4,411 |
| Bus stops | 860 | 495 |
| Pavement works on the day | 456 | 154 |

The proof, manual wheelchair: the step-free way crosses a mapped barrier on 46% of Glasgow trips (Edinburgh 64%), and Causeway finds a way that fits for 71% of those (Edinburgh 58%). Glasgow's lower rate is partly thinner mapping: the median share of the way we can't judge is 70%. The streets to check first are Gardner Street, Pitt Street, John Street, Dalhousie Street and West Campbell Street.

## Reversing it

Remove `glasgow-central` from `scripts/areas.ts` and the city from `apps/web/src/lib/cities.ts`, and delete its data files. Nobody sees Glasgow without the preview flag, so nobody loses anything.
