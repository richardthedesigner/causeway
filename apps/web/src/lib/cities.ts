import type { Place } from "./plan-types";
import type { HolidayDivision } from "./opening-hours";

export interface City {
  id: string;
  name: string;
  /** Short coverage line shown under the search box. */
  coverage: string;
  graph: string;
  /** Protomaps extract for the base map. */
  basemap: string;
  /** Search index: places with access tags, addresses, postcodes (scripts/build-places.ts). */
  index: string;
  /** Bus network from BODS GTFS (scripts/build-bus.ts). */
  bus?: string;
  /** Street works on pavements: Street Manager in England (scripts/build-works.ts), the Scottish Road Works Register in Edinburgh (scripts/build-srwr.ts). */
  works?: string;
  /** Rail network for live lift outages (London only for now). */
  network?: string;
  /** Council footway surfaces and widths, a separate layer joined at load (DATA-06, D-008). Edinburgh only. */
  footways?: string;
  /** Environment Agency flood areas over our paths, for live flood warnings (DATA-07). England only. */
  floods?: string;
  /** Park gates from OS Open Greenspace (DATA-08). */
  greenspace?: string;
  /** Open OpenStreetMap notes about the ground, from the build (DATA-08). */
  osmNotes?: string;
  /** The Great British Public Toilet Map, cut to this city (DATA-09). */
  toiletMap?: string;
  /** OpenBenches, cut to this city (DATA-37): benches OSM lacks join the rest stops. */
  benches?: string;
  /** TfL taxi ranks (London, DATA-43): the fallback when no route fits. */
  taxiRanks?: string;
  /** Road noise per edge (Defra for England, DATA-42; Scottish Government for Edinburgh, DATA-50): the "Quieter streets" option. */
  noise?: string;
  /** The GLA's Cool Spaces (London, DATA-45): heat refuges in search and, in a heat alert, on the route. */
  coolSpaces?: string;
  /** UKHSA region for heat and cold health alerts (England only, D-066). */
  ukhsaRegion?: { code: string; name: string };
  /** SEPA's Water of Leith level at Murrayfield (Edinburgh, D-066). */
  riverLevel?: boolean;
  /** Built but not yet open to everyone: only in the picker with the preview flag on (WIN-09, D-116, lib/city-preview.ts). */
  preview?: true;
  /** Whose bank holidays apply to opening hours (SMALL-01). */
  holidays: HolidayDivision;
  liveLifts: boolean;
  weatherAt: [number, number];
  start: Place;
  places: Place[];
  credit: string;
}

const OSM = "Map data © OpenStreetMap contributors (ODbL). Base map: Protomaps. Extra places: Overture Maps Foundation (CDLA Permissive 2.0). Bus timetables: Bus Open Data Service, Open Government Licence v3.0. Toilets: Great British Public Toilet Map, Public Convenience Ltd (CC BY 4.0). Extra benches: OpenBenches contributors (CC BY-SA 4.0). Starting limits for kerbs and rest stops: Inclusive Mobility (Department for Transport, 2021), Open Government Licence v3.0. Weather and gusts: Open-Meteo (CC BY 4.0). Air quality, pollen and UV: Copernicus Atmosphere Monitoring Service, via Open-Meteo.";
const UKHSA = "Heat and cold health alerts: UK Health Security Agency, Open Government Licence v3.0.";
/** OS Code-Point Open postcodes in search (DATA-57, D-124): the attribution its licence asks for. */
const CODEPOINT = "Postcodes: contains OS data © Crown copyright and database right; contains Royal Mail data © Royal Mail copyright and database right; contains National Statistics data © Crown copyright and database right.";

export const CITIES: City[] = [
  {
    id: "edinburgh",
    name: "Edinburgh",
    coverage: "Central Edinburgh: Old and New Town, Southside, Stockbridge, Bruntsfield.",
    graph: "graph/edinburgh-central.graph.pack.json.gz",
    basemap: "basemap/edinburgh-central.pmtiles",
    index: "places/edinburgh-central.pack.json.gz",
    bus: "graph/edinburgh-central-bus.json",
    works: "live/edinburgh-central.works.json",
    footways: "graph/edinburgh-central-footways.json",
    greenspace: "places/edinburgh-central.greenspace.json",
    osmNotes: "places/edinburgh-central.osm-notes.json",
    toiletMap: "places/edinburgh-central.toiletmap.json",
    benches: "places/edinburgh-central.openbenches.json",
    noise: "places/edinburgh-central.noise.json",
    riverLevel: true,
    holidays: "scotland",
    liveLifts: false,
    weatherAt: [55.9486, -3.1999],
    start: { id: "causewayside", name: "Causewayside", kind: "Southside / demo address", lon: -3.1812, lat: 55.9385 },
    places: [
      { id: "waverley", name: "Edinburgh Waverley", kind: "Railway station", lon: -3.1893, lat: 55.952, venue: true },
      { id: "grassmarket", name: "Grassmarket", kind: "Old Town", lon: -3.196, lat: 55.9476 },
      { id: "nms", name: "National Museum of Scotland", kind: "Chambers Street", lon: -3.1897, lat: 55.9469, venue: true },
      { id: "victoria-street", name: "Victoria Street", kind: "Old Town", lon: -3.1937, lat: 55.9484 },
      { id: "st-giles", name: "High Street by St Giles'", kind: "Royal Mile", lon: -3.1907, lat: 55.9496 },
      { id: "meadows", name: "The Meadows", kind: "Park", lon: -3.1925, lat: 55.9405 },
    ],
    credit: `${OSM} Terrain: LiDAR for Scotland, Open Government Licence v3.0. Pavement surfaces, widths and gritting routes: Copyright City of Edinburgh Council, contains Ordnance Survey data © Crown copyright and database right 2021 and 2026, Open Government Licence v3.0. Road works, street cafés and events: Scottish Road Works Register, Open Government Licence v3.0. Park gates: contains OS data © Crown copyright and database right. ${CODEPOINT} River levels: SEPA, Open Government Licence v3.0. Road noise: Noise Mapping Scotland, © Scottish Government, contains Ordnance Survey data © Crown copyright and database right 2024, Open Government Licence v3.0.`,
  },
  {
    id: "glasgow",
    name: "Glasgow",
    coverage: "Central Glasgow: the city centre, Merchant City, Finnieston, Kelvingrove and the University, Glasgow Green and the Gorbals.",
    preview: true,
    graph: "graph/glasgow-central.graph.pack.json.gz",
    basemap: "basemap/glasgow-central.pmtiles",
    index: "places/glasgow-central.pack.json.gz",
    bus: "graph/glasgow-central-bus.json",
    works: "live/glasgow-central.works.json",
    greenspace: "places/glasgow-central.greenspace.json",
    osmNotes: "places/glasgow-central.osm-notes.json",
    toiletMap: "places/glasgow-central.toiletmap.json",
    benches: "places/glasgow-central.openbenches.json",
    noise: "places/glasgow-central.noise.json",
    holidays: "scotland",
    liveLifts: false,
    weatherAt: [55.8611, -4.2502],
    start: { id: "george-square", name: "George Square", kind: "City centre", lon: -4.2502, lat: 55.8611 },
    places: [
      { id: "glasgow-central", name: "Glasgow Central", kind: "Railway station", lon: -4.2578, lat: 55.8603, venue: true },
      { id: "queen-street", name: "Glasgow Queen Street", kind: "Railway station", lon: -4.2508, lat: 55.8621, venue: true },
      { id: "cathedral", name: "Glasgow Cathedral", kind: "Townhead", lon: -4.2344, lat: 55.8629, venue: true },
      { id: "kelvingrove", name: "Kelvingrove Art Gallery and Museum", kind: "West End", lon: -4.2906, lat: 55.8685, venue: true },
      { id: "peoples-palace", name: "People's Palace", kind: "Glasgow Green", lon: -4.2369, lat: 55.8515, venue: true },
    ],
    credit: `${OSM} Terrain: LiDAR for Scotland, Open Government Licence v3.0. Road works, street cafés and events: Scottish Road Works Register, Open Government Licence v3.0. Park gates: contains OS data © Crown copyright and database right. ${CODEPOINT} Road noise: Noise Mapping Scotland, © Scottish Government, contains Ordnance Survey data © Crown copyright and database right 2024, Open Government Licence v3.0.`,
  },
  {
    id: "newcastle",
    name: "Newcastle and Gateshead",
    coverage: "Grey Street and the Monument down to the Quayside, across to Gateshead and BALTIC.",
    graph: "graph/newcastle-gateshead.graph.pack.json.gz",
    basemap: "basemap/newcastle-gateshead.pmtiles",
    index: "places/newcastle-gateshead.pack.json.gz",
    bus: "graph/newcastle-gateshead-bus.json",
    works: "live/newcastle-gateshead.works.json",
    floods: "live/newcastle-gateshead.flood-areas.json",
    greenspace: "places/newcastle-gateshead.greenspace.json",
    osmNotes: "places/newcastle-gateshead.osm-notes.json",
    toiletMap: "places/newcastle-gateshead.toiletmap.json",
    benches: "places/newcastle-gateshead.openbenches.json",
    noise: "places/newcastle-gateshead.noise.json",
    ukhsaRegion: { code: "E12000001", name: "North East" },
    holidays: "england-and-wales",
    liveLifts: false,
    weatherAt: [54.97, -1.607],
    start: { id: "grey-street", name: "Grey Street", kind: "City centre", lon: -1.6123, lat: 54.9722 },
    places: [
      { id: "baltic", name: "BALTIC Centre for Contemporary Art", kind: "Gateshead Quays", lon: -1.5977, lat: 54.969, venue: true },
      { id: "monument", name: "Grey's Monument", kind: "City centre", lon: -1.6127, lat: 54.9738 },
      { id: "quayside", name: "Quayside", kind: "Newcastle riverside", lon: -1.6036, lat: 54.9696 },
      { id: "millennium-bridge", name: "Gateshead Millennium Bridge", kind: "Tilting footbridge", lon: -1.5995, lat: 54.9697 },
    ],
    credit: `${OSM} Terrain: © Environment Agency, Open Government Licence v3.0. Flood warnings: Environment Agency, Open Government Licence v3.0. Road noise: Defra strategic noise maps, Open Government Licence v3.0. ${UKHSA} Park gates: contains OS data © Crown copyright and database right. ${CODEPOINT}`,
  },
  {
    id: "london",
    name: "London",
    coverage: "Westminster and Canary Wharf, joined by the Jubilee line and DLR. More of London later.",
    graph: "graph/london-jubilee.graph.pack.json.gz",
    basemap: "basemap/london-jubilee.pmtiles",
    index: "places/london-jubilee.pack.json.gz",
    bus: "graph/london-jubilee-bus.json",
    works: "live/london-jubilee.works.json",
    floods: "live/london-jubilee.flood-areas.json",
    greenspace: "places/london-jubilee.greenspace.json",
    osmNotes: "places/london-jubilee.osm-notes.json",
    toiletMap: "places/london-jubilee.toiletmap.json",
    benches: "places/london-jubilee.openbenches.json",
    noise: "places/london-jubilee.noise.json",
    taxiRanks: "places/london-jubilee.taxi-ranks.json",
    coolSpaces: "places/london-jubilee.cool-spaces.json",
    holidays: "england-and-wales",
    network: "graph/london-network.json",
    ukhsaRegion: { code: "E12000007", name: "London" },
    liveLifts: true,
    weatherAt: [51.502, -0.07],
    start: { id: "parliament-square", name: "Parliament Square", kind: "Westminster", lon: -0.1263, lat: 51.5007 },
    places: [
      { id: "canada-square", name: "Canada Square", kind: "Canary Wharf", lon: -0.0195, lat: 51.5049 },
      { id: "westminster-abbey", name: "Westminster Abbey", kind: "Westminster", lon: -0.1275, lat: 51.4994, venue: true },
      { id: "museum-docklands", name: "Museum of London Docklands", kind: "West India Quay", lon: -0.0235, lat: 51.5075, venue: true },
    ],
    credit: `${OSM} Terrain: © Environment Agency, Open Government Licence v3.0. Lines, stations, station toilets, lift status, how busy stations are, taxi ranks and Cabwise: Powered by TfL Open Data. Flood warnings: Environment Agency, Open Government Licence v3.0. Road noise: Defra strategic noise maps, Open Government Licence v3.0. ${UKHSA} Cool Spaces: Greater London Authority. Park gates: contains OS data © Crown copyright and database right. ${CODEPOINT}`,
  },
];

export const cityById = (id: string) => CITIES.find((c) => c.id === id) ?? CITIES[0]!;
