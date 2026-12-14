/**
 * Acceptance journeys, as data. Each is reproducible against the committed
 * snapshot; the live variant (Phase 3) re-runs the same journeys against a
 * freshly built graph with live overlays.
 *
 * Coordinates are public places, not private addresses.
 */
export interface Journey {
  id: string;
  title: string;
  from: { label: string; lon: number; lat: number };
  to: { label: string; lon: number; lat: number };
}

export const EDINBURGH_JOURNEYS: Journey[] = [
  {
    id: "waverley-grassmarket",
    title: "Waverley Station to the Grassmarket",
    from: { label: "Edinburgh Waverley concourse", lon: -3.1893, lat: 55.952 },
    to: { label: "Grassmarket", lon: -3.196, lat: 55.9476 },
  },
  {
    id: "royal-mile-victoria-street",
    title: "Royal Mile (High Street) to Victoria Street",
    from: { label: "High Street by St Giles'", lon: -3.1907, lat: 55.9496 },
    to: { label: "Victoria Street", lon: -3.1937, lat: 55.9484 },
  },
  {
    id: "market-street-high-street",
    title: "Market Street to the High Street (the Cockburn Street climb)",
    from: { label: "Waverley Market Street entrance", lon: -3.1905, lat: 55.9513 },
    to: { label: "High Street at Cockburn Street", lon: -3.1883, lat: 55.9502 },
  },
];

/** Phase 1 area journeys (central Edinburgh graph). Causewayside is the demo address. */
export const EDINBURGH_CENTRAL_JOURNEYS: Journey[] = [
  ...EDINBURGH_JOURNEYS,
  {
    id: "causewayside-museum",
    title: "Causewayside to the National Museum of Scotland",
    from: { label: "Causewayside", lon: -3.1812, lat: 55.9385 },
    to: { label: "National Museum of Scotland, Chambers Street", lon: -3.1897, lat: 55.9469 },
  },
  {
    id: "causewayside-waverley",
    title: "Causewayside to Waverley Station",
    from: { label: "Causewayside", lon: -3.1812, lat: 55.9385 },
    to: { label: "Edinburgh Waverley concourse", lon: -3.1893, lat: 55.952 },
  },
];

/**
 * The origin journey: a city-centre hotel to BALTIC (which is in Gateshead).
 * "If Causewayside cannot do this one well, nothing else matters."
 */
export const NEWCASTLE_JOURNEYS: Journey[] = [
  {
    id: "grey-street-baltic",
    title: "Grey Street to BALTIC Centre for Contemporary Art",
    from: { label: "Grey Street (city-centre hotels)", lon: -1.6123, lat: 54.9722 },
    to: { label: "BALTIC Centre for Contemporary Art, Gateshead", lon: -1.5977, lat: 54.969 },
  },
];

/** London: wheeling plus step-free Underground, where a live lift outage at an interchange forces a reroute. */
export const LONDON_JOURNEYS: Journey[] = [
  {
    id: "parliament-square-canada-square",
    title: "Parliament Square to Canada Square, Canary Wharf",
    from: { label: "Parliament Square", lon: -0.1263, lat: 51.5007 },
    to: { label: "Canada Square, Canary Wharf", lon: -0.0195, lat: 51.5049 },
  },
];

/**
 * Central Glasgow (WIN-09). The hills are the test: High Street up to the Cathedral, Gilmorehill to the
 * University, and Garnethill above Sauchiehall Street.
 */
export const GLASGOW_JOURNEYS: Journey[] = [
  {
    id: "central-george-square",
    title: "Glasgow Central to George Square",
    from: { label: "Glasgow Central, Gordon Street entrance", lon: -4.2578, lat: 55.8603 },
    to: { label: "George Square", lon: -4.2502, lat: 55.8611 },
  },
  {
    id: "queen-street-cathedral",
    title: "Queen Street station to Glasgow Cathedral (the High Street climb)",
    from: { label: "Glasgow Queen Street, George Square entrance", lon: -4.2508, lat: 55.8621 },
    to: { label: "Cathedral Square", lon: -4.2354, lat: 55.8628 },
  },
  {
    id: "kelvingrove-university",
    title: "Kelvingrove Art Gallery to the University of Glasgow (Gilmorehill)",
    from: { label: "Kelvingrove Art Gallery and Museum", lon: -4.2906, lat: 55.8685 },
    to: { label: "University of Glasgow, main gate on University Avenue", lon: -4.2885, lat: 55.8722 },
  },
  {
    id: "buchanan-garnethill",
    title: "Buchanan Street to the Glasgow School of Art (Garnethill)",
    from: { label: "Buchanan Street at Sauchiehall Street", lon: -4.2526, lat: 55.8644 },
    to: { label: "Glasgow School of Art, Renfrew Street", lon: -4.2638, lat: 55.8664 },
  },
  {
    id: "trongate-glasgow-green",
    title: "Trongate to the People's Palace, Glasgow Green",
    from: { label: "Glasgow Cross, Trongate", lon: -4.2453, lat: 55.8567 },
    to: { label: "People's Palace", lon: -4.2369, lat: 55.8515 },
  },
  {
    id: "st-enoch-gorbals",
    title: "St Enoch to the Citizens Theatre, over the Clyde",
    from: { label: "St Enoch Square", lon: -4.2559, lat: 55.8573 },
    to: { label: "Citizens Theatre, Gorbals Street", lon: -4.2556, lat: 55.8509 },
  },
];
