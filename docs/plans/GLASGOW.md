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

1. Area, scripts and a `build-city` workflow, because the session container can't reach OSM, BODS or Protomaps. (PR 1)
2. Run the workflow; it opens a PR with Glasgow's data.
3. Wire Glasgow into the app behind a preview flag, add it to the speed budget and the proof, and run `pnpm proof`.
4. Add Glasgow to the weekly data refresh.

## Reversing it

Remove `glasgow-central` from `scripts/areas.ts` and the city from `apps/web/src/lib/cities.ts`, and delete its data files. Nobody sees Glasgow without the preview flag, so nobody loses anything.
