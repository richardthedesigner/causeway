# North star: the best way to get about for disabled people, above Google Maps

Richard, 2026-12-13: "set your sights on the best product in the industry, above google maps, and work towards it."

This page benchmarks the best products, names where Causeway can win outright and where it can only match, and ranks the work. The rows are WIN-01 to WIN-09 in the [roadmap](../ROADMAP.md#beat-the-best).

## The bar: what the best do today

Checked 2026-12-13. Sources at the end.

| Product | What it does for wheelchair and mobility users | Where it stops |
|---|---|---|
| Google Maps | A "Wheelchair accessible" option on transit routes since 2018; walking legs that avoid steps where it knows of them; stairs flagged on walking routes since November 2024; wheelchair icons on places (Accessible Places); hands-free Gemini on walking routes since January 2026 | One setting for everyone. Nothing found on kerbs, gradient, camber, surface or width. Data from Local Guides, so patchy outside the US, "might not be updated in real time" and "cannot account for unannounced construction" [1][2][10] |
| Apple Maps | Walking, transit and cycling directions; iOS 26 adds preferred routes and visited places | No step-free or wheelchair walking option found [3] |
| Citymapper | Step-free routes in 27 regions, Edinburgh included: avoids stairs and wide platform gaps, picks the right entrance, slows walking times | Stations and transit only. No street-level kerbs, slopes or surfaces [4][5] |
| TfL Go | Step-free journeys across London's network, with live lift status (To confirm: current feature set) | London transit only |
| openrouteservice | Open wheelchair routing and isochrones with limits on incline, kerb height, surface and width [11] | A developer API, not a product; OSM data only, no LiDAR slopes, no live pavement state |
| AccessMap (University of Washington) | The closest method to ours: personal uphill and downhill limits, kerb ramps, raised kerbs and steps avoided, screen-reader directions | A research tool in a few US cities; adding a city needs complete pavement data [6] |
| Wheelmap, AccessNow, AccessAble, Euan's Guide | Crowd-rated or surveyed places (green, amber, red; reviews; detailed access guides). Euan's Guide is based in Edinburgh | Places only. No routes [7][8] |
| Route4U | Wheelchair navigation on surveyed kerbs and surfaces | Few cities, council-funded pilots (Portsmouth) [9] |
| Waymap, GoodMaps | Step-by-step navigation for blind and partially sighted people, indoors and out (To confirm: UK coverage) | Mapped venues and stations only |

The best-in-class bar, then, is Google's reach and speed, Citymapper's station knowledge, AccessMap's personal limits and Wheelmap's crowd. Nobody combines them, and nobody says what they don't know.

## Where Causeway already wins

- **Fit to one body, not a wheelchair icon.** Gradient, kerb height in millimetres, camber, surface, width, rest and toilet intervals, battery range, per device (D-013, D-043, D-054).
- **Honest about gaps.** Unknown ground is shown, named and reportable (FEAT-03). Google says "if there are any".
- **Live conditions on the pavement.** Roadworks, scaffolding, café tables, lifts, floods, ice and gritting (DATA-02 to DATA-07).
- **To the door.** Routes end at an entrance that fits, not a pin (D-018).
- **Says why.** "Avoids Cockburn Street (9.6% uphill). Adds 4 minutes." (`explain`).

## Where we lose

- **Reach.** Three pilot areas against the world. Whole cities are deferred by Richard (DEF-02, DEF-09).
- **Speed.** Google answers instantly. Our first screen and route searches are slower (SPEED-11 to 15).
- **Being there.** Google is already on the phone. We are a web page with no install push, no sharing and no offline packs.
- **Proof.** No tester has confirmed our numbers (RES-01 to RES-03). We claim to beat Google without evidence. This is the weakest point and only Richard can fix it.

## The strategy

Playbook: niche focus (Porter's focus strategy: serve one segment better than broad players can) and, as a hypothesis to test, Hamilton Helmer's "counter-positioning": a broad map is unlikely to publish "we don't know this pavement" across the world, because it would make the whole map look weak. We can, because our promise is depth in a place, not breadth.

So: **don't chase breadth. Be undeniably better in the cities we cover, prove it, and make it spread person to person.** Breadth waits until the proof exists.

What we break on purpose: map apps sell coverage. We sell proof that a route fits, and we publish how often the obvious way doesn't. No general map will publish that number about itself.

## Ranked roadmap

Ranked by score: how decisively it beats the best (1 to 5) times how many people it reaches (1 to 5), divided by cost (1 cheap to 5 dear). Claude hours are build time; pounds are cash. The first ranking put "Your reach" first; a critic pass moved it down, because it would turn unchecked costs into a confident-looking map before RES-01 has checked them. The order follows the score, with one exception on purpose: testers sit second, because they cost Richard's time rather than Claude's, and every later claim depends on them.

| Rank | ID | What changes | Best practice | What it affects | Cost | Score | How to reverse |
|---|---|---|---|---|---|---|---|
| 1 | WIN-01 | **The proof.** For hundreds of trips in each city, route the step-free way a general map would give, and count how often it crosses a mapped barrier outside each person's limits (kerbs, slopes, widths, surfaces), and whether Causeway finds a way that fits. A report in the repo; a public page only with Richard's yes | Evidence before claims; benchmarking against the incumbent's best case | Scripts and docs only | 6 Claude hours, £0. Richard 20 min to read | 5×4÷1 = 20 | Delete the script and report |
| 2 | WIN-02 | **Testers** (RES-02, RES-03, RES-01): five wheelchair and scooter users, three blind and partially sighted users, in Edinburgh, checking WIN-01's worst cases on the ground | Usability testing with 5 users per group (Nielsen); co-design with disabled people (social model) | Every cost estimate; the proof's credibility | Richard about 20 hours; about £840 for 8 people (£40 an hour for 2 hours, plus travel; To confirm). Plan: [TESTERS.md](TESTERS.md). Needs consent and a privacy note for health data | 5×5÷4 = 6 | n/a |
| 3 | WIN-03 | **Speed parity**: a route in under 2 s on a mid-range Android (SPEED-12 to 15, PR #94) | Core Web Vitals; Doherty threshold (under 400 ms per step feels instant) | First screen, worker | 10 to 15 Claude hours across the rows; Richard 15 min with a real phone | 3×5÷2 = 7.5 | Per PR |
| 4 | WIN-04 | **Share a route that fits** (FEAT-11, then FEAT-12): a link that opens the same journey for a carer or friend, never the profile | Viral loops (Andrew Chen); privacy by design (UK GDPR art. 25) | URL state, route screen | About 8 Claude hours, £0 | 3×4÷2 = 6 | Links stop resolving; nothing stored |
| 5 | WIN-05 | **Arrive by** (FEAT-05), which Google and Citymapper both have | Parity on table stakes (Kano "must-be") | Trip settings, worker | About 6 Claude hours, £0 | 1×4÷2 = 2 | Hide the option |
| 6 | WIN-06 | **Freshness on every claim**: each band says how old its data is and where it came from; "still there?" from community reports | Data provenance (W3C PROV); Waze-style confirmation loops | Street bands, route panel | About 6 Claude hours, £0. Depends on the Supabase project being shared (FEAT-35) | 4×3÷2 = 6 | Hide the dates |
| 7 | WIN-07 | **Install and offline**: an install prompt and offline city packs (FEAT-08) | Progressive web app install criteria; offline first | Service worker, home sheet | About 12 Claude hours, £0 | 2×3÷3 = 2 | Turn off the prompt; packs are opt-in |
| 8 | WIN-08 | **Your reach**: everywhere you can get to in 5, 10 and 15 minutes, for your device, with unsure stretches apart, as a map and a list for screen readers. openrouteservice has wheelchair isochrones; ours would use one person's own limits and live state | Isochrone maps (accessibility planning) | Router, worker, map layer, one button | 12 to 16 Claude hours, £0 | 4×3÷3 = 4 | Remove the button |
| 9 | WIN-09 | **Glasgow** (DEF-09), once WIN-01 and WIN-02 show the depth holds | Land and expand | Data builds, a fourth city | 3 to 5 Claude days; Richard's licence email | 3×3÷5 = 1.8 | Drop the city from `cities.ts` |

Trade-off: WIN-01, WIN-04 and WIN-08 take Claude time that would otherwise go to v3 polish (FEAT-81 onwards). They don't touch v3's screens, so both can run at once, but Richard's review time is shared. WIN-02 is the one only Richard can unlock, and it matters most.

## Sources

1. BGR, "What Google Maps' Wheelchair-Accessible Routes Actually Tell You", 2 Oct 2026. https://www.bgr.com/2271448/google-maps-wheelchair-accessible-routes-what-they-show/
2. Winbuzzer, "Google Maps Brings Gemini to Walkers and Cyclists", 30 Jan 2026. https://winbuzzer.com/2026/01/30/google-maps-gemini-walking-cycling-navigation-xcxwbn/
3. 9to5Mac, "Here's everything new coming to Apple Maps in iOS 26", 25 Jul 2025. https://9to5mac.com/2025/07/25/heres-everything-new-coming-to-apple-maps-in-ios-26/
4. Citymapper, "Inclusive navigation: Citymapper's step-free routes" (undated). https://citymapper.com/news/2262/inclusive-navigation-citymappers-step-free-paths
5. Citymapper, "Now in Edinburgh: Tram extension and step-free routes". https://content.citymapper.com/news/2549/now-in-edinburgh-tram-extension-and-step-free-routes
6. Taskar Center, University of Washington, "AccessMap", updated April 2026. https://tcat.cs.washington.edu/projects/accessmap
7. Wheelmap on the App Store. https://apps.apple.com/app/wheelmap/id399239476
8. AccessNow on the App Store. https://apps.apple.com/us/app/-/id1485306841
9. Portsmouth News, "Innovative app to improve wheelchair accessibility in Portsmouth". https://www.portsmouth.co.uk/news/politics/innovative-app-to-improve-wheelchair-accessibility-in-portsmouth-1313694
10. 9to5Google, "Google Maps stairs", 26 Nov 2024. https://9to5google.com/2024/11/26/google-maps-stairs/
11. openrouteservice, "Routing options" (wheelchair restrictions). https://giscience.github.io/openrouteservice/api-reference/endpoints/directions/routing-options
