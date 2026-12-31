# Build log

A running record of what was built, newest first. Each entry links the decision (DECISIONS.md) and any GitHub issue that follows it up. Commit messages carry the detail; this is the map. What's still outstanding is in [OPEN_ITEMS.md](OPEN_ITEMS.md).


## 2026-12-31 (no second-long freeze after loading)

SPEED-34, PR #176. D-141. [Numbers](perf/2026-12-31-speed-34.md).
- The footpath network goes to the map in pieces of 4,000 lines instead of all 34,500 at once. On an Edinburgh repeat visit the longest freeze after the page loads falls from about 0.94 s to 0.25 s; the footpaths finish drawing about 0.2 s later.

## 2026-12-31 (the route in under a second)

SPEED-35, PR #175. D-140. [Numbers](perf/2026-12-31-speed-35.md).
- Picking a destination sends the route request straight away, so the route engine works while the page re-renders. If you've already let Causeway use your location, it asks for your position quietly when you start typing, so the request needn't wait for it. Edinburgh repeat visit, destination to route: 1.23 to 0.61 s (classic), 1.46 to 0.82 s (design v3).

## 2026-12-31 (typing never builds the letter lists)

SPEED-33, PR #174. D-139. [Numbers](perf/2026-12-31-speed-33.md).
- The search's first-letter lists are built in a worker as soon as the index is ready. Words are worked out only for the entries a search looks at. The freeze when typing a destination on an Edinburgh repeat visit: about 480 to 140 ms in both designs.

## 2026-12-31 (live news doesn't take you off your route)

STAB-40. D-138.
- In London the route is worked out again every 5 minutes with TfL's lift status. Anyone more than 400 m into a journey was then told "You're off the route" while on it, and anyone on a second route was moved to the first. Late weather did the same in every city.
- You now stay on the route you chose, at the point you've reached, with nothing said twice. If your route is no longer possible, the best one takes over.
- The end-to-end check walks 600 m of a second route in London and brings new lift news.
- On the design v3 map, late weather no longer clears the street names and walks the stone again.

## 2026-12-31 (typing a destination freezes less)

SPEED-32, PR #172. D-137. [Numbers](perf/2026-12-31-speed-32.md).
- The search warm-up no longer waits for idle moments, which a drawing map never leaves; it runs in 30 ms slices. The freeze when typing a destination on an Edinburgh repeat visit: about 1.05 to 0.65 s (classic), 0.86 to 0.65 s (design v3). Destination to route about 0.1 s sooner in both.
- The footpath network goes to the map once per network and is coloured by a style rule, so a theme or slopes change no longer resends 34,500 lines. The map looks the same.

## 2026-12-31 (design v3, the critics' points)

FEAT-115 to FEAT-120, PR #171. D-136. Stills 6 to 8 in [docs/ux/v3/review/launch](ux/v3/review/launch/). Design v3 is still behind its flag.
- **"Fits" says what it can't vouch for** beside the word: "First 100 m not checked".
- **Other ways** show their own bar and unmeasured metres, and why a quicker one isn't first.
- **The board** folds runs of short, easy streets into one row. Bus rows give live times where there are any, and the wheelchair space.
- **The map**: the stone stands beside a short stretch and points at it, streets that stop you are red, labels hide as little of the route as they can.
- **Search**: distances down the right, no repeated kind or postcode, and "Access not mapped" where we don't know.
- **First visit** says what the app does. Limits can be changed in setup.
- **Navigation**: a slight bend has a slight arrow.
- **Desktop**: the panel is as tall as what's in it.

## 2026-12-31 (the best route first)

SPEED-23, PR #169. D-135. [Numbers](perf/2026-12-31-speed-23.md).
- The route worker sends the best route as soon as it has it; the other routes and the trade-offs follow. Destination to route on an Edinburgh repeat visit: 1.57 to 1.34 s. The routes found are the same.

## 2026-12-31 (a refresh that can't half-build the buses)

STAB-38, PR #170.
- With BBBike down, the data refresh wrote Edinburgh's bus file without any stop's shelter, seat or kerb facts. The pull request was caught before it merged.
- The bus file is now written once, when it is whole. Without this week's OpenStreetMap file, stops keep the facts they had, and one city failing no longer stops the rest.
- The table on each refresh counts stops with facts, and the refresh fails if they drop by more than 20%.

## 2026-12-31 (design v3, ready to switch on)

FEAT-84, FEAT-95, FEAT-99, FEAT-72, FEAT-75, SMALL-31, PR #154. D-134. Stills in [docs/ux/v3/review/launch](ux/v3/review/launch/).
- **One design v3**: On the street, on phone and desktop. The Line, Signal, the moment and `/v3-lab` are deleted.
- **Where each street's facts came from, and when**: "Mapped 2022" beside the slope, the full source on opening, a re-check offered when it's old.
- **When nothing fits**: "Get as close as you can" sits where GO would be.
- **When a route starts or ends short of its pin**: dots on the map and in the bar, and "About 100 m at the start isn't checked".
- **GO says what it can't vouch for**: "278 m unmeasured" or "100 m not checked", inside the button.
- **Navigation**: the map takes about a third of the screen, up from an eighth. This street and the next show; "Whole way" opens the rest. Bare turns name their street.
- **Rides** carry a bus in the bar and "About every 15 min" on the board.
- **Unmeasured ground never turns green**: with reduced motion on, every colour change started a tiny transition, so an unmeasured street could show green for a frame. Both designs fixed.
- **Arrival times are always UK time**, in navigation and in what you share. Both designs.
- **"Keep under 4%"** only when the way does; otherwise "Gentler", with its real steepest part. Both designs.
- **No signal**: the first route after opening now draws. Its code used to load only then.
- **Setup**: Next stays in sight, and walking aids and prams are in the list. **Search**: results have the sheet to themselves.
- **Checks**: `scripts/a11y-v3.mjs`, and `DESIGN_V3=1` runs the end-to-end journeys, the older accessibility checks and the screenshots in the new design. `scripts/v3-tour.mjs` takes a still of every screen.

## 2026-12-31 (quicker search as you type)

SPEED-31, PR #168. D-133. [Numbers](perf/2026-12-31-speed-31.md).
- A name search now reads only the places whose words start with the same letters as what was typed: on average 4.5 to 1.0 ms a search, with identical results.

## 2026-12-31 (December's dependency updates)

UPD-07 to UPD-10, STAB-35 to STAB-37, PR #162.
- **29 packages and 5 GitHub Actions**, among them Next.js 16.5, MapLibre 6.23, Playwright 1.66 and TypeScript 7. The data refresh runs on Node 24, like everything else.
- **"Routes are for" row**: a newer axe-core found its spoken name didn't match its visible words, so voice control could miss it. The visible words are now the name.
- **Data refresh**: retries a download, then carries on without that city. BBBike being down had stopped all four.
- **DuckDB 2** drops the old lambda syntax that the Overture places script used; updated before it could break a refresh.
- **A lit street stays lit** on the map when the weather answers late and the route is worked out again (design v3).
- **Screenshot baselines** redrawn on GitHub's own runner, after #155's were drawn in a cloud session that smooths type differently.

## 2026-12-31 (the home panel 0.9 s sooner)

SPEED-30, PR #167. D-132. [Numbers](perf/2026-12-31-speed-30.md).
- On a repeat visit the "Where to?" panel paints 0.9 s sooner in Edinburgh (2.74 to 1.80 s): the map now gets the footpath network one frame after the panel has painted, instead of in the same step.
- `pnpm perf:web --debug` lists long frames and the scripts in them; `PROFILE=file.cpuprofile` writes a main-thread CPU profile.

## 2026-12-31 (search words on first use)

SPEED-29, PR #165. D-131. [Numbers](perf/2026-12-31-speed-29.md).
- The search index builds each entry's search words on first use, in idle time, instead of all at once: Edinburgh's index builds in about 50 ms instead of 190 ms. Search results are unchanged.
- `pnpm perf:web --debug` now names the largest-paint element. It is the home panel, which waits for the route engine, so this did not move the largest paint (SPEED-30).


## 2026-12-31 (the map sooner on a repeat visit)

SPEED-26, PR #164. D-130. [Numbers](perf/2026-12-31-speed-26.md).
- On a repeat visit the base map no longer waits for the graph and search index: Edinburgh's map draws 0.6 to 0.8 s sooner. The search index still waits; starting it early slowed everything by about 1 s.

## 2026-12-31 (Glasgow: every postcode, the right Subway frequency)

DATA-57, DATA-59, PR #156. D-129.
- **Every postcode in search**, from OS Code-Point Open. Glasgow 1,211 to 3,396; other cities at their next refresh. House numbers still only where OSM has them: no open UK address points exist.
- **Subway frequency**: 15 trains an hour at peak and 10 midday, as SPT says, not 30 and 20. Each timetable trip ran one and a half laps.
- **Repeated bus runs counted once**: Glasgow's X19 had 156.


## 2026-12-31 (iOS: guidance with the screen locked; our own type)

FEAT-108, FEAT-109, PR #155. D-127, D-128.
- **Lock screen**: in the iOS app a journey keeps following you with the screen locked, speaks through iOS (ducking music), and shows the next turn, its distance, a hazard coming up and the arrival time as a Live Activity and in the Dynamic Island.
- **`Guidance` widget extension** and `GuidancePlugin`, registered in `AppBridgeViewController`. Minimum iOS 16.2.
- **Type**: Atkinson Hyperlegible and its Mono are served from our own site, 96 KB in six subset files. Google Fonts is gone from the page, the service worker and the CSP.

## 2026-12-31 (green checks, and a refresh that checks itself)

STAB-29, STAB-32, STAB-33, STAB-34, SEC-29, PR #157. D-126.
- **Two screenshots** had kept `main` red since 14 December. One still said "0.6 cm" where the app says "6 mm". The other showed toilet opening hours from the live data behind the dialog. New pictures from CI's browser; the limits are unchanged.
- **Saved places** no longer slide under the sheet for half a second when the base map arrives.
- **The weekly refresh** starts the full checks on its own pull request.
- **Dependencies**: six open advisories cleared, one critical (certifi, used only by the data refresh). Dependabot now covers the Python packages.

## 2026-12-31 (the router starts before the page hydrates)

SPEED-27, PR #158. [Numbers](perf/2026-12-31-speed-27.md).
- **`lib/prestart-worker.ts`** creates the router worker as the page's script runs, for the city the page will open, and the planner adopts it with any messages it already sent. Edinburgh repeat visit: "Where to?" 1.70 to 1.34 s.
- A saved city that isn't the first no longer loads twice on opening.

## 2026-12-17 (next data sources: profile, lamps, help points, Subway)

DATA-55, DATA-33, DATA-34, DATA-56, PR #145. D-121 to D-123.
- **Changes of level from the full profile**: a step near a stretch's end is now found at build, with where it sits. Adds 1 or 2 stretches per city.
- **Street lamps**: a stretch within reach of lamp columns is lit. Edinburgh's lighting known on 25,912 edges, up from 15,324.
- **Help points and toilets**: police stations and taxi ranks searchable without a name; gender-neutral toilets say so.
- **Glasgow Subway**: was routing as a step-free tram. Now stairs-only stations are out for step-free routes, and Govan and St Enoch's lifts are used but flagged.

## 2026-12-17 (a faster start on a repeat visit)

SPEED-25, PR #147. D-120. [Numbers](perf/2026-12-17-speed-25.md).
- **Nearest bench and toilet** for every edge: number keys and one arcsine per edge. 417 to about 190 ms in Edinburgh, same values.
- **Unpacking the graph**: attributes built as one object literal. Same graph, byte for byte.
- Edinburgh on a repeat visit: "Where to?" 2.10 to 1.75 s, destination to route 1.43 to 1.34 s.

## 2026-12-17 (timed against Google Maps and Citymapper)

SPEED-20. [Numbers](perf/2026-12-17-speed-20.md).
- **Opening Edinburgh, warm**: Causeway paints first (0.15 to 0.28 s; Google 0.43 s, Citymapper 1.0 s) and moves 19 KB (Google about 230 KB). Its largest paint, the place list, comes last (2.7 to 3.9 s).
- **A route from a link, warm**: Google about 1.0 s, Citymapper 1.7 s, Causeway 2.3 to 2.6 s. The gap is work on the device, not downloads: SPEED-25 and SPEED-26.

## 2026-12-15 (an iOS app for the App Store)

WIN-12, PR #142. D-119.
- **`apps/ios`**: a Capacitor 9 shell around the web app's static export. Every city's graph, places and base map are inside it (about 40 MB), so it routes with no signal from the first launch.
- **Native where it counts** (`apps/web/src/lib/native.ts`): location with one prompt, a haptic tap with every spoken instruction (three for a hazard), the share sheet. Browsers keep their own APIs, so the website is unchanged.
- **In the app** there is no install or "keep offline" offer; Your data says every city comes with the app. Shared links point at the website.
- **Ready for review**: iPhone only, location reason in `Info.plist`, privacy manifest (nothing collected), no export compliance question, a 1024 px icon with no transparency.
- **`ios` workflow**: builds for the simulator, unsigned, on PRs that touch the app.

## 2026-12-14 (install the app, keep a city offline)

WIN-07 and FEAT-08, PR #134. D-118. [Stills](ux/v3/review/offline/).
- **"Use it with no signal"** on the home sheet once you have a recent or saved place: one button installs the app (where the browser allows) and keeps the city, with its size first (Edinburgh up to 16 MB, Newcastle 4.4, London 7.7).
- **iPhone and iPad**: the Add to Home Screen steps, iOS 26 included.
- **Your data** has "With no signal": what's kept, Remove, Install.
- **Service worker**: the app page opens offline at any address, and the Google type is kept.
- `pnpm offline:check`: keeps Edinburgh, goes offline, reopens; axe light and dark; reflow at 320 px and 200% text.

## 2026-12-15 (England's terrain is back)

DATA-54. D-117.
- **England's slopes** come from the Environment Agency's 5 km LiDAR DTM tiles, which download without an account, instead of its WCS, which refuses every request. The next data refresh rebuilds Newcastle, Gateshead and London gradients.
- **The weekly data refresh landed** for the first time (#133), after Richard let GitHub Actions open pull requests.

## 2026-12-14 (Glasgow, in preview)

WIN-09, PRs #137 and #138. D-116. [Plan](plans/GLASGOW.md).
- **Glasgow city centre** is a fourth city: the centre and Merchant City, Finnieston, Kelvingrove and the University, the Cathedral, Glasgow Green and the Gorbals. Out of the city picker unless the address has `?preview`.
- **Same open data as Edinburgh**: OSM, Phase 5 LiDAR at 50 cm, buses, road works, road noise, park gates, toilets, benches and Overture places. Kerbs, surfaces and lighting are thinner in OSM; no council pavement layer and no Subway yet (DATA-56, DATA-57).
- **The proof** now covers Glasgow: for a manual wheelchair the step-free way crosses a barrier on 46% of trips, and Causeway finds a way that fits for 71% of those.
- **`build-city` workflow** builds every data file for one area on a runner and opens a PR. Glasgow joins the weekly refresh.
- **Fixed for every city**: the search index build (Overture's pinned release had gone) and LiDAR reads that failed on runners and left gaps in the slopes.
## 2026-12-14 (arrive by a time)

WIN-05 / FEAT-05, PR #135. D-114. Design v3, behind the flag.
- **"Leave by 21:39 to arrive by 22:42"**: tap the route's arrival line for "When" (Now, In 30 min, In 1 hour, Leave at, Arrive by).
- **The worker finds the latest leaving time** that arrives on time, trying a few times because bus waits change through the day, then plans in full from it.
- **Rides get the whole gap**, not the average wait: "Usually there about 22:31. That allows 10 min for a long wait at the stop." Too late even now says so.
- Opening hours, toilets and crowding follow the leaving time found. `node scripts/arrive-by-check.mjs` checks it in a browser, with axe, light and dark.

## 2026-12-14 (the proof's slopes hardened)

RES-13, DATA-36, PR #136. D-113. [The proof](research/proof.md).
- **A LiDAR slope just over someone's limit is "not known", not a barrier.** The margin is 10 cm of height across the window: 1 point over 10 m, 2 points at 5 m. Mapped gradients get none.
- **A change of level is not a slope.** A short, very steep pitch on otherwise level ground (decks, podiums, quay walls), a short stretch whose baseline reached another level, and a bridge interpolated steeper than 1 in 12 are now not known: 379 stretches in Edinburgh, 110 in Newcastle, 67 in London. `pnpm tsx scripts/mark-level-changes.ts` applied it to the committed snapshots; every build now does it.
- **The proof, manual wheelchair:** Edinburgh 77% to 64%, Newcastle 77% to 71%, London 66% to 33%.
- A fresh-context critic found the first version's 50 m stretch could run on along a long neighbour and hide a hill, and that the thresholds are calibrations; both fixed or said.

## 2026-12-14 (navigation: how was it?)

FEAT-93, PR #132. D-112. On arrival, under "You're there.", v3 asks "How was it?": Good, Mixed or Bad.
- **Good** is one tap: a good note on each stretch nobody had measured and on the way in, then "Noted." with where and Undo.
- **Mixed or Bad** opens the note sheet with that answer chosen and the route's stretches, unmeasured first.
- Done stays in reach at 320 px with 200% text (sticky bar, the panel takes more room on arrival); focus moves to Undo and back.
- `pnpm a11y` now checks the arrival: axe in dark, and the answers, Undo and Done on screen at 320 px and 200% text.
## 2026-12-14 (MapLibre downloads once)

SPEED-24, PR #127. D-111. [Numbers](perf/2026-12-14-speed-24.md).
- **111 KB less JavaScript** on a cold visit: the page loads MapLibre from the same files as its worker, so the shared code downloads once.

## 2026-12-14 (the data refresh can pass its own check)

DATA-52, DATA-53, PRs #125 and #126. D-110.
- **A graph build with more than a tenth of its terrain missing now fails**, so the refresh keeps last week's slopes. The Environment Agency's LiDAR service refuses every request; the second refresh run would have taken London and Newcastle from 5,583 and 3,140 edges with a gradient to 7 and 198. A new source is DATA-54, waiting on Richard.
- **Two tests no longer pin last month's data** (Newcastle works, Edinburgh setts). Checked against both the committed data and the second refresh's.
- **SEPA's road noise service is found** (`Noise_Road_L16H_ALL`), and the refresh PR lists failing tests.

## 2026-12-14 (roadworks on the right street)

DATA-48 to DATA-51, PR #120. D-105 to D-108.
- **Works are pinned to their street by USRN.** Street Manager and the Scottish register give each works its street's USRN; the works file now carries the USRNs of nearby pavements. A works closes both pavements of a wide road, which the 8 m distance rule missed, and no longer spills onto a side street at the corner.
- Starts working once the weekly refresh has built the USRN tables. 5 new tests.
- **OpenBenches benches already in OSM are recognised by OSM's `openbenches:id` tag.** The API field the builder read never existed, so only the 10 m rule worked.
- **Edinburgh gets road noise** from Scotland's Round 4 maps (SEPA), so "Quieter streets" can be offered there too once the refresh has built it.
- **"Quieter streets" works in London and Newcastle now.** Defra's coverage service refuses every request, so the values come from its map service: one colour per 5 dB band, read through the legend. Newcastle: 5,193 edges with road noise, 2,262 at 65 dB or more; London: 3,092 and 1,434.
- **The weekly refresh can land.** The first run (started from this session) failed its app check, so it never opened a PR. Now it opens a draft that lists the failing tests (DATA-52), and the USRN extractor reads OS's GeoPackage.

## 2026-12-14 (faster route searches)

SPEED-15, PR #123. D-109.
- **Route plans 29 to 36% faster**, same routes: searches use node positions and typed arrays. Edinburgh's slowest plan 1.29 to 0.78 s unslowed.

## 2026-12-14 (addresses by street)

SPEED-22, PR #122. D-104.
- **Edinburgh's search index 0.95 to 0.88 MB** gzipped: addresses listed by street in the web copy. Search results unchanged.

## 2026-12-14 (the search index downloads packed)

SPEED-05, PR #121. D-103. [Numbers](perf/2026-12-14-speed-05.md).
- **Edinburgh's search index 1.30 to 0.95 MB** gzipped: packed by column like the graph, coordinates as short steps. Lossless; search is ready about 0.27 s sooner on Fast 4G.

## 2026-12-14 (the graph downloads packed)

SPEED-06, PR #119. D-102. [Numbers](perf/2026-12-14-speed-06.md).
- **Edinburgh's graph 3.9 to 2.6 MB** gzipped and 84 to 17 MB of text: provenance kept once, lists written by column. Lossless; routing no slower.
- **Edinburgh "Where to?" 5.54 to 4.35 s** on Fast 4G with 4x CPU (6.32 s before SPEED-13). LCP 6.10 to 4.98 s, map drawn 9.88 to 8.69 s.
- **Checks**: typecheck, tests (5 new), knip, web typecheck and build, `pnpm e2e` (OpenBenches 404s as on `main`; the saved-place check failed once in three runs, STAB-29).

## 2026-12-14 (faster first visits, and a service worker that stops re-downloading)

SPEED-13, SPEED-19, PR #117. D-096. [Numbers](perf/2026-12-14-speed-13-19.md).
- **The city starts downloading as the page opens**: a script in the head starts the routing files at 0.2 s instead of 1.5 s. Edinburgh "Where to?" 6.32 to 5.54 s, Newcastle 2.55 to 2.19 s, London 2.35 to 2.19 s on Fast 4G with 4x CPU.
- **The service worker checks by ETag, at most every six hours**, instead of fetching every city file again on each visit; pages fall back to the cache after three seconds; MapLibre's worker code is cached.
- **`perf:web --warm`** measures a repeat visit under the service worker. The test server now answers ETags with a 304, as Vercel does.
- **Checks**: typecheck, tests (4 new), web typecheck, web build, `pnpm e2e` (the three OpenBenches 404s also fail on `main` until the first data refresh, D-095), offline reload checked by hand.
- **Found**: Edinburgh's graph is 84 MB of JSON; SPEED-06 promoted. SPEED-20 (time against Google Maps and Citymapper) needs a browser.


## 2026-12-14 (On the street: a board you can use)

FEAT-96, PR #114. The second critic's best moves above Google Maps, on the street sheet (D-093).
- **Tap a street, see it.** Each row on the board is a button. It lights its stretch on the map and its segment in the bar. A tap lowers the sheet to half first, so the map shows it; keyboard focus lights it and leaves the sheet open.
- **Arrival time** under the minutes, from the trip's leaving time.
- **"Tell us what it's like"** on the unmeasured street opens the report at that street, with the router's words for what's missing. This is the loop of D-084, where the problem is.
- **Map fix**: after the locate button, the route stopped framing itself. The map kept the locate padding and fitBounds added its own, so nothing fit ("Map cannot fit within canvas"). Both fits now clear it first.
- **Checks**: typecheck, tests (4 new in `street-way.test.ts`), build, `pnpm a11y`. Stills `street-lit-*` and `street-tellus-*` in `docs/ux/v3/directions/`.
- **Not done**: who measured each stretch and when (FEAT-99).

## 2026-12-14 (design v3: the map speaks the bar's language)

FEAT-97, FEAT-98, PR #116. D-090 addendum.
- **One language for unmeasured ground**: saffron hatched on the line and on its tag, as on the bar. Measured ground is ink, rides ink with paper dashes, what's in the way solid tomato. The green and white dashes a critic saw were an older overlay; it is hatched in v3 now.
- **Tags keep off the line**: the line is sampled into small boxes the placement avoids. The destination, blockers, unmeasured ground and the lit band may cross it rather than vanish.
- **Checks**: 609 tests (2 new for the line), typecheck, `pnpm a11y`.

## 2026-12-13 (navigation: the map follows you)

FEAT-94, PR #112. In v3 navigation the map turns so the way ahead is up, keeps you low in the window between the turn card and the ribbon, and zooms to show the next turn and the street after it.
- **Bug fixed**: the page handed the map a new route list at every position fix, so it reframed the whole route each time and never followed you, in either design.
- The bearing comes from the route, not the compass, and only changes when the way has turned by more than 12 degrees.

## 2026-12-14 (TfL crowding, taxi ranks, Cool Spaces, road noise, USRN)

DATA-40, DATA-42, DATA-43, DATA-45, DATA-46, PR #118. D-097 to D-101.
- **How busy** on Tube legs: usually quiet, busy or very busy when you reach the station, the first quieter leave time within the hour, and TfL's live reading when leaving now. `pnpm build:crowding`.
- **Take a black cab** when no route fits in London: the nearest open taxi ranks, and Cabwise minicab firms with wheelchair cars. `pnpm build:taxis`.
- **Cool Spaces** in London search, and "Places to cool down" on the route during a heat alert. `pnpm build:cool`.
- **Quieter streets**: Defra road noise per edge and a trade-off when a route has 150 m or more beside loud traffic. `pnpm build:noise`. Data comes with the weekly refresh.
- **OS Open USRN** per walking edge, the join key for works and council layers. `pnpm build:usrn`. Data comes with the weekly refresh.
- **Fixed**: OpenBenches returned only the nearest 20 benches without a `limit`. Now 687 in Edinburgh, 128 in London, 2 in Newcastle, committed so the app and e2e no longer 404.
- **Checks**: typecheck, tests (15 new), knip, web build, a11y, e2e.

## 2026-12-13 (OpenBenches, new data rows, Ireland)

DATA-37, DATA-47, DATA-35 (started), PR #115. D-095.
- **OpenBenches as rest stops**: `pnpm build:benches` cuts OpenBenches (CC BY-SA 4.0) to each city. Benches OSM lacks join the graph before the router indexes rest stops, so "More benches" counts them. Added to the weekly refresh; openbenches.org is blocked from the cloud container, so the first data comes from the refresh.
- **Roadmap**: DATA-37 to DATA-47 from re-ranking the survey's unbuilt finds. DATA-38 (National Rail station data) waits on Rail Data Marketplace registration.
- **Ireland**: first look recorded in [DATA_SURVEY_UK §13](DATA_SURVEY_UK.md#13-ireland-first-look).
- **Licence emails**: Edinburgh and Glasgow drafted in [ACCESS_REQUESTS.md](plans/ACCESS_REQUESTS.md) for Richard to send.

## 2026-12-13 (design v3: the list lights the map)

FEAT-74, FEAT-89, FEAT-90, PR #106. D-090 addendum.
- **A street in the list lights its stretch on the map**: halo under the line, its tag first and outlined, camera moves only if it's out of view. `lib/band-focus.ts`.
- **One blocker tag with a count**: "34 steps + 5 more", short enough to sit beside the stone on a phone at 200% text.
- **Toilets as WC chips** in the tag layer, kept off the tags.
- **Fixed**: a lit tag drifted off the map because CSS `scale` multiplied its position; the stone's bob lost its rotate for the same reason.

## 2026-12-13 (design v3: street names and the stone on the map)

FEAT-83, PR #106, stacked on #105. D-090.
- **Tags on the line**: each stretch's name and condition beside the route ("Bruntsfield Terrace / Nobody has measured, 133 m"), coloured as its band, placed so none covers another, the stone, the ends or the map's buttons. `lib/map-tags.ts` (pure, tested) and `components/v3/route-tags.ts`.
- **The stone on the map** rests on the stretch that decided the verdict and, on a new journey, hops along the route to it while the tags rise behind it.
- **The map itself in v3**: warm paper base map, quieter footway network and alternatives, rides as a plain ink line, the ends as rings.
- **Fixed on the way**: SMALL-32, the map no longer zooms to your location after framing a new route.
- **Checks**: typecheck, tests (16 new), knip, web build, `pnpm a11y` with a new map block: every verdict, light and dark, axe clean, no tag over another, the stone, the buttons or the panel; 390 px at 200% text in forced colours; no layer with the flag off.
- **Not done**: a count for extra blockers (FEAT-89); WC badges can sit under tags (FEAT-90); linking a band in the list to its stretch (FEAT-74).

## 2026-12-13 (design v3: On the street)

FEAT-88, PR #108. Richard found v3 "fine but underwhelming". Three bolder directions were built in the app and shot as stills; Richard chose On the street (D-093).
- **Diagnosis**: everything was loud, the best idea (the streets as bands) was buried in identical green cards, home was the old app in new paint, the stone was a sticker, and a 94% sheet hid the map.
- **On the street**: the map is the hero under a short sheet. The verdict comes first as a plate, then one bar to scale, one sentence ("278 m nobody has measured / 82% of the way measured for your chair"), the streets as a board with the unknown row inverted and the stone on it, and "Another way fits" when one does. Home is verdict-led rows. Light and dark.
- **Kept for comparison** behind `?v3dir=line|signal|base` until Jonny's critique (FEAT-95).
- **Critics**: the first ranked Street above Signal above Line; the second, against Google Maps, Apple Maps and Citymapper, scored Street 6 to 8. Its map points went to PR #106; the rest is FEAT-96.
- **Checks**: typecheck, tests, web build, `pnpm a11y`, and `node scripts/v3dir-a11y.mjs street` (axe light and dark, 320 px at 200% text). Stills: `node scripts/v3dir-stills.mjs`, in `docs/ux/v3/directions/`.

## 2026-12-13 (security: the December advisories)

SEC-28, PR #110. New advisories failed `pnpm audit --audit-level high`, the first step of CI, on `main` and every PR.
- **Next.js** 16.3.8 to 16.4.6: two critical remote code execution holes (the image optimiser with SVGs, GHSA-2464-fhr4-w9xw; `use cache` functions returning typed arrays, GHSA-673q-mjm6-r5xr) and a high denial of service through Server Actions (GHSA-p3m5-59mp-jv5r). None reached production: the site is a static export with `images.unoptimized`, and uses no `use cache` or Server Actions.
- **zod** 4.6.5 to 4.6.7 (GHSA-mrhx-c7xc-m3w5), pulled in by knip, now 6.56.0. Dev only.
- **vite** 8.3.2 to 8.4.2 (GHSA-587h-7wmj-h5pm, Windows only), vitest's peer. Added as a direct dev dependency, because a pnpm override does not reach an auto-installed peer. Dev only.
- **Checks**: audit clean at high, typecheck, 556 tests, knip, web build, `pnpm a11y`.


## 2026-12-13 (share a journey as a link)

WIN-04, FEAT-11. D-094. A link opens the same journey on someone else's phone, planned for their own needs. Places only, never the device.
- **Checked.** Unit tests for the link both ways and its checks (`apps/web/test/share-link.test.ts`). In the built app at 390 px: an Edinburgh link with a start opens straight on the route; a London link without one keeps the destination and asks where you're starting from. axe finds nothing, and every screen reflows at 200% text.


## 2026-12-13 (the proof, and the north-star roadmap)

WIN-01, PR #109. D-092. Benchmark of the best ([NORTH_STAR.md](plans/NORTH_STAR.md)) and `pnpm proof` ([report](research/proof.md)).
- **What it does.** 150 random trips of 300 m to 1.5 km per area, plus the acceptance journeys, same seed every run. Routes each with a general map's step-free option, then checks every stretch against six presets. Counts mapped barriers, ground we can't judge, and whether Causeway finds a way that fits. About a minute for all three areas.
- **What it found.** For a manual wheelchair, the step-free way crosses a mapped barrier on 77% of trips in central Edinburgh and in Newcastle, and 66% in London's zone. Slopes are most of it. Causeway finds a way that fits for 56%, 61% and 83% of those, and says plainly when none does.
- **Doubts.** LiDAR on multi-level ground (Canary Wharf reads Upper Bank Street as 26% downhill) and the steepest-10-m rule may push these up: DATA-36 and RES-13. Leaving out slopes on stretches under 15 m lowers them by 2 to 13 points.

## 2026-12-13 (navigation: stops left on a ride)

FEAT-92. The nav plan's rides carry their stops. The navigator counts the stops left and, once the stop before yours has gone by, says "Get off at the next stop, Dean Bridge." rather than warning by distance alone. The v3 ride band counts down "4 stops" to "Get off next".

## 2026-12-13 (design v3: navigation)

FEAT-87, PR #107. Navigation gets a layout of its own in v3, not today's screen on new tokens (D-091).
- **The ribbon**: the turn as a big figure with "Then", and below it the way ahead as street bands, you on the first with how much is behind you along its foot. Turns are the joins between bands. The first unmeasured band ahead carries the stone.
- **The card**, a calmer map-first layout, was built beside it for comparison. Richard chose the ribbon on 2026-12-13 and the card was deleted.
- **Both**: End where GO was, in ink; "Tell us" in the bar on unmeasured ground; arriving is the Fits stone and "You're there."; the turn's tile takes the fill of the ground you turn into.
- **Critic.** A fresh-context critic scored the first cut 5/10: numbers that disagreed, a tap at the top, End in tomato, and "car navigation with v3 paint". The fixes and the ribbon came from that.
- **Checks**: typecheck, tests (15 new in `nav-way.test.ts`), web build. `pnpm a11y` checks the ribbon: axe in light and dark, and at 320 px with 200% text nothing runs off the side, the panels don't cover each other and End is on screen. Stills: `scripts/v3-nav-stills.mjs`, pack in `docs/ux/v3/review/nav/`.
- **Not done**: stops left on a ride (FEAT-92), arrival's way in and "How was it?" (FEAT-93), a map that follows you (FEAT-94).

## 2026-12-12 (design v3 across the whole app, behind the flag)

FEAT-81, PR #105. Richard asked for the new UI throughout and chose to build first, with Jonny's critique after (D-089).
- **Every screen** takes v3 through one token layer (FEAT-82): `data-design="v3"` on `<html>` from an inline script in `layout.tsx`, and a token remap in `globals.css`. Flag off, nothing changes.
- **Home sheet** (FEAT-85): "Where to?" first; "This trip" folded to one row (`components/v3/TripSummary.tsx`) that opens the settings in place; reporting and Your data secondary; "Places in" the city only when nothing is saved or recent.
- **Device** (FEAT-77): "How do you get around?"; the chosen preset fills saffron and shows its highest kerb and steepest uphill large.
- **Saved** (FEAT-78): saved places as verdict cards in the search list; "Saved." with the stone after saving.
- **Report** (FEAT-79): Good or Bad, then what, then Send, on the chosen colour; "Noted." with Undo until the sheet closes (no time limit, WCAG 2.2.1).
- **Map** (FEAT-76): the route line in mint, saffron dots for unmeasured, tomato dots for steps, on a dark casing.
- **Fixed on the way**: SMALL-29, kerb limits under 1 cm read in mm.
- **Checks**: typecheck, 556 tests, knip, web build. `pnpm a11y` gains a block for the new v3 screens (home, trip open, device, the three report steps): axe finds nothing in light or dark, and nothing runs off the side at 320 px with 200% text. Flag-off checks unchanged.
- **Not done**: street name tags and the stone on the map (FEAT-83); saved cards in `pnpm a11y` and navigation's own v3 layout (FEAT-86); real-device screen readers (STAB-27).

## 2026-11-24 (design v3: the route result, approved)

FEAT-64, PR #97. The coordinator row for design v3. Sub-agents built FEAT-65 to FEAT-69 in that order (PRs #98 to #101 and #103); each PR was reviewed against the handoff and the rejection list before merging. The decisions are D-088. Richard approved the route result as built after the design review (recordings and stills in `docs/ux/v3/review/`). The flag stays off by default.
- **Changed along the way.** Richard asked for a stone whose states read without colour: FEAT-73, a live 3D draft, waits on Jonny (PR #102). v3 reaches only the route result, so the rest of the app went back to Jonny: FEAT-80.
- **Tidied.** Removed duplicate DEF-04 to DEF-07 rows left by an old merge; trimmed FEAT-70's stale note.

## 2026-11-24 (design v3: accessibility, checks and the review pack)

FEAT-69, PR #103. The route moment and the unfolded way ([handoff](handoff/DESIGN_V3_HANDOFF.md), D-088) checked in the built app on a 390 by 844 phone, flag on, the manual wheelchair, Monday 5 October 2026 at 12:00 UTC, on three journeys: Warrender Park Road to the Grassmarket (Unsure), Middle Meadow Walk to the Breakfast Bothy on Melville Drive (Fits), St Andrew Square to Advocate's Close (Doesn't fit). With the flag off the app is as it was: all 48 screenshots match `main`'s, captured on the same machine.
- **What passed.** axe finds nothing in either state for any verdict, light or dark. Chromium's accessibility tree reads the moment as word (`h1`), flag, destination and time, button; unfolded, the destination heading, the time, the pill, the sentence, the bands as one list item each ("Bruntsfield Terrace, nobody has measured, 133 metres."; "Two streets nobody has measured, 74 metres: Gilmour's Close, Grassmarket."), the note, today's lines, the other ways, then the bar. The live region says "Showing the way, street by street." and "Showing the verdict.". Focus goes to GO (to the destination when nothing fits) and back to the button. The hidden state is `inert`. Button, Enter, swipe up, Escape, the bar's Back and swipe down all work. Reduced motion is a 200 ms cross-fade with no movement, no bob and no flight. In greyscale every verdict, unknown, blocked and ride band reads from words and icons. Contrast meets the tokens file's figures (below).
- **What failed, and is fixed** (`unfold.module.css`, `RouteUnfold.tsx`):
  - At large text the moment's "Pull up for the way" kept 48 px while its words needed 135, so they spilled over the flag. Its grid rows are `max-content` now, so nothing shrinks below its words and the moment scrolls; the held button is opaque while it scrolls.
  - The bar sat over the end of the unfolded way: fully scrolled, the map credits ended 55 px under it. The list is padded by the bar's height while it shows (and the scroll padding too, for keyboard focus).
  - In forced colours GO, Back, Read aloud and the moment's button had no edge. Each has a transparent 2 px border that becomes one there. Back and Read aloud grow with the text so the icon never spills.
  - The big time read "41min". The space is in the text now.
- **Contrast** (WCAG 2.2): `--fill-ink` on mint 9.85, saffron 10.65, tomato 5.61; ink on the ground 16.33, muted 11.04; the unlit band's edge 4.16 on the ground and 3.80 on a hatch stripe (3 needed); saffron words on the ground 10.77, on a stripe 9.85; ink on a ride band 12.81; the tomato word on the moment's ground over the lightest map 4.64.
- **Not changed**: today's controls under the way are 40 to 44 px (SMALL-28); the device line says "Kerbs up to 0.6 cm" where D-054 asks for "6 mm" (SMALL-29); system Back leaves the app (SMALL-30); with the flag off the Start bar hides the end of the sheet too (STAB-28). The map's City and Map layers buttons are covered and inert while the moment shows, and v3 adds nothing at the top.
- **`pnpm a11y`** adds a block (nothing rearranged) that runs all of the above for the three verdicts: axe on both states in light and dark, the reading order, each band's sentence, focus, both announcements, inert, every way to fold and unfold, reduced motion and forced colours in dark, and at 320 px with 200% text no sideways scroll, whole distances, controls of 48 px (GO 56 px), the button whole and in reach, and the end clear of the bar.
- **Screenshots**: left alone. The baselines are CI's and CI's `check` job stops at `pnpm audit` (STAB-24), so a baseline made here would fail there. Folded into STAB-25.
- **Review pack** in `docs/ux/v3/review/`: `unfold-unsure-390x844.mp4` (moment 2 s, unfold, 3 s, Escape, 2 s), `unfold-fits-390x844.mp4` and `unfold-doesnt-fit-390x844.mp4` (1.5, 2.5, 1.5 s), all 780 by 1688, H.264, 30 fps; the Unsure moment and unfolded way beside the prototype's frames in dark and light at 390 px, at 320 px and at 200% text; and a greyscale sheet of all three journeys in both states. The recordings slow the page's clock (CSS through Chromium's Animation domain, script timers in step) and take a 2x screenshot per frame, so the motion is the app's own at its own timings.
- **Not tested**: VoiceOver and TalkBack on real phones (STAB-27, Richard). Windows High Contrast itself: only Chromium's forced colours emulation.
- Phase 2 rows: FEAT-76 map, FEAT-77 device, FEAT-78 saved, FEAT-79 report. "Tell me when someone measures it" stays out until notifications exist.

## 2026-11-23 (design v3: the route moment)

FEAT-68, PR #101. The route moment and the way it unfolds into ([handoff](handoff/DESIGN_V3_HANDOFF.md)), behind the `v3` flag. With the flag off the app is as it was: all 48 screenshots match `main`'s, captured on the same machine, and a route asks for no stone and no display face.
- **Phone.** A new journey's result opens on the moment: the word as the page's `h1`, the flag (with the verdict's icon), the destination and time, the stone, and "Pull up for the way". The ground covers the map at 92%; the sheet waits hidden under it at 94%. Pull up, press the button or swipe up 40 px, and the moment fades as the sheet's top shows the destination, the time as a big figure, the fill pill, the sentence, the bands, the note, today's card lines (a failed live feed, a closure gone round, opening hours, door, gate) and the other ways. Back, Read aloud and GO sit in a bar at the bottom: nothing to tap at the top (D-035, D-036). Swipe down from the top of the sheet, Back or Escape folds it. The hidden state is `inert`, a polite live region says which is showing, and focus goes to GO, or to the button on the way back.
- **New or returning.** A journey is its start and destination. The first result for it in a visit opens on the moment; a journey this visit has already shown opens unfolded. A re-plan of the same journey (weather, live data, a device switch, another way) keeps what is on screen. While a new journey is planned, today's loading line shows rather than the last journey's answer (`openingView` in `components/v3/route-moment.ts`).
- **The stone walks.** It shrinks in 350 ms and hops in 700 ms after 200 ms (`--ease-hop`), onto a box measured from its band after layout: the first unlit band (Unsure, its `data-stone-slot`), the last band (Fits) or the blocked band (Doesn't fit). Those two have no room of their own, so they get a perch: the stone sits on the band's top edge at the right, and the band moves down to make room (`stone` on `StreetBand`). It follows its band as the band rises, then lands in the list and scrolls with it.
- **Motion** follows the handoff's table with `transform` and `opacity` only: folding has no delays, only the first eight bands stagger. Under reduced motion it is a 200 ms cross-fade; rules in `unfold.module.css` (and the stone's swap in `v3.module.css`) are more specific than the global one, so it stays for v3 only.
- **Every state.** Doesn't fit: the tomato word and the blocker; unfolded, the closest route's bands end on the blocked band, then "What you can do" on the ground with a plain heading. Light theme: the moment and the bands stay on the ground; today's lines take its colours through token overrides on the unfolded block. Large text: a smaller stone, the word wraps, the moment scrolls with "Pull up" held at the bottom.
- **Desktop** (768 px and up): the docked panel keeps its card, with the bands and the stone in place of the strip. No moment.
- **Words** all come from `route-verdict.ts`. Added: `momentLine` ("Grassmarket, 41 min"; no time when nothing fits) and `readAloud`, for the Read aloud button. Tests in `apps/web/test/route-moment.test.ts`.
- **Lazy.** `RoutePanel` reads the flag after mount and loads the v3 components with `next/dynamic`. With the flag off the first-load JavaScript grows by about 6 KB (the flag reader, the loader, the branches in `RoutePanel`); no v3 component, style, face or stone loads.
- `page.tsx` changes by one prop (`onSheetFull`).
- Real journeys (manual wheelchair, Monday 5 October 2026, 12:00 UTC): Warrender Park Road to the Grassmarket is Unsure, 41 min, 250 m unknown, the 23 and the 2, and the stone lands on Bruntsfield Terrace (133 m). Middle Meadow Walk to Melville Drive fits, 5 min, steepest 3.4%. St Andrew Square to Advocate's Close doesn't fit: 34 steps on Craig's Close.
- Found: the map cannot light a band's stretch (FEAT-74), so bands are not focusable; desktop has no bands for "Doesn't fit" (FEAT-75); the no-signal line is still above the way (SMALL-27); the FEAT-66 fixture plans without the works file, so the app's Grassmarket route has 250 m unknown, not 175 m (STAB-26).

## 2026-11-23 (design v3: stone, bands, fill pill)

FEAT-67 and FEAT-70, PR #100. The pieces the route moment is built from ([handoff](handoff/DESIGN_V3_HANDOFF.md)). Nothing in the app uses them yet: with the flag off every existing screen is the same as on `main` (48 of 48 screenshots match).
- `apps/web/src/components/v3/Stone.tsx`: the stone as a decorative image (`alt=""`, `role="presentation"`), 2x and 3x through `srcset`. It bobs (3.2 s, 8 px, 1.5 degrees) only when `idle` and motion is allowed. Changing state cross-fades in 200 ms. Under reduced motion the app's global rule makes that an instant swap.
- `VerdictPill` (in `RouteStrip.tsx`) takes `variant="fill"`: a solid `--ok-fill`, `--caution-fill` or `--stop-fill` with `--fill-ink` text, in the display face, with the same icon and word. Without the prop it renders exactly as before.
- `apps/web/src/components/v3/StreetBand.tsx`: `StreetBand` (an `<li>`) and `StreetBandList` (`<ol aria-label="The way, street by street">`). A measured band is `--ok-fill` whatever the route's verdict; the route's doubt is in its unlit bands. Unknown is unlit: a 2 px `--unknown-edge` edge, a hatch, the name and "Nobody has measured" in `--caution-fill`, the distance large underneath, and room on the right for the stone (`data-stone-slot`, which gives way as text grows). Blocked is `--stop-fill` with the blocker as its condition. Neither a blocker nor a ride shows a distance: in its place a blocker says "Blocked" and a ride says "Ride", each with an icon. A ride has no verdict fill.
- Distances follow the device's unit (D-074) through `formatDistance`, and never wrap: when the text needs the width, the distance drops to its own line. A screen reader hears one sentence a band, from `bandLabel` (FEAT-66). With `onFocusBand` a band with a stretch to light is a button of 48 px or more, with a focus ring that reads on every fill.
- `/v3-lab`: every state of the three on made-up props, labelled as fixtures, including the shapes the router really gives (rides, bands of a few metres, a street twice, no slope data, a blocker of 0 m). With the flag off it shows "Nothing here" and asks for no v3 code, stone or display face. Nothing links to it. `pnpm a11y` checks it: axe in light and dark, 320 px at 200% text, one sentence a band, and the flag off.
- No change to `globals.css`: the v3 tokens are used as `var(--…)` and the few rules Tailwind can't say are in `components/v3/v3.module.css`, which loads only with a v3 surface.
- FEAT-70: `scripts/build-preview.sh` copies the stones, and `Stone` asks for them by a relative path. The script had stopped working on `main` (Next 16 picks Turbopack); it now passes `--webpack`. `scripts/serve-out.mjs` serves `.webp` and `.woff2` with their types.
- Found: a merged unknown band has no way to show its street names to someone looking (FEAT-72); the lab is not in `pnpm screenshots` because the baselines are CI's (STAB-25).

## 2026-11-23 (design v3: street bands)

FEAT-66, PR #99. The data for the route moment ([handoff](handoff/DESIGN_V3_HANDOFF.md)). Nothing on screen changes: no component reads it yet, and the router's results are the same.
- `streetBands()` in `apps/web/src/lib/street-bands.ts`: the route as one band per stretch, in travel order. Unnamed paths, the few metres to a stop and lifts join a street. A band is unknown when more than half its metres carry a critical unknown, by the router's own test (`hasCriticalUnknown`, now exported and used by `summarise`). Unknown bands next to each other merge ("Nine streets") and keep their names. A ride is its own band ("Bus 23 to Forrest Road"). Walking bands' metres add up to `walkM` exactly.
- The worker attaches the bands to each route as `streetBands`, one optional field. On a "none" result the closest route ends with the blocker as a last band of 0 m: the closest route stops short of the blocker, so no stretch on it holds it.
- `apps/web/src/lib/route-verdict.ts`: the verdict word, the flag, the unfolded sentence, the note line and a band read aloud. Distances follow the device's unit (D-074).
- A fixture from the real router: Warrender Park Road to the Grassmarket by manual wheelchair. It is Unsure, 175 m unknown of 540 m, and takes the 23 and the 2. Regenerate with `pnpm tsx scripts/street-bands-fixture.ts`.
- Found: the note's "Adds n min" has no figure in `PlanResult` (FEAT-71); the worker's own copies of two router tests (SMALL-26); `pnpm e2e` fails on `main` in London (STAB-23).

## 2026-11-23 (design v3: tokens, flag, stones)

FEAT-65, PR #98. The groundwork for design v3 ([handoff](handoff/DESIGN_V3_HANDOFF.md)). Nothing on screen changes: no component uses any of it yet.
- The v3 tokens from [tokens.css](ux/v3/tokens.css) are appended to `apps/web/src/app/globals.css` as plain `:root` variables, the way the existing tokens are. No existing token or rule changed. They are not in the Tailwind theme yet; FEAT-67 can add the ones it wants as utilities.
- Bricolage Grotesque, the v3 display face, is served from our own origin (`apps/web/src/app/type/`, SIL Open Font Licence). Atkinson still comes from Google Fonts, but a new face from there would have been a new outside request, so this one is ours. A browser only fetches it when text uses `--font-display`. Checked in a browser: a visit with the flag off asks for no Bricolage file and no stone.
- `apps/web/src/lib/design-flag.ts`: v3 is on with `?v3` (remembered under `cw-design-v3`) or `NEXT_PUBLIC_DESIGN_V3=1`. `?v3=0` forgets it. Read once per page load. Safe in the static export and when storage throws. Nothing reads it yet.
- The four stones (`fits`, `unsure`, `nope`, `fog`) as WebP with transparency in `apps/web/public/stone/`: 3x is 676 by 550, 2x is 451 by 367, for a stone drawn up to 225 by 183 CSS px. 13 to 16 KB each. The service worker has no precache list, so they are only fetched when shown.
- Found: `pnpm e2e` fails on `main` in the London lift test (STAB-23), and CI's `check` job stops at `pnpm audit` (STAB-24).

## 2026-10-09 (sharing on production)

DEP-09 and SEC-26. Sharing is set up on Supabase (`rlcppigbsggjrhkvexmb`, London) and the Vercel variables are set.
- `apps/web/scripts/vercel-ignore.sh` skipped a redeploy of a commit already built, because there was nothing to compare. New `NEXT_PUBLIC_*` variables are fixed at build time, so production never got them. A redeploy of the same commit now always builds.
- Migration `0010_search_paths.sql`: the community report trigger searches `extensions`, where Supabase keeps PostGIS. Before this every new community report failed on `st_intersects`. Already applied live by hand. Four older trigger functions get `search_path = public` too, as Supabase's Security Advisor asks.
- The favicon 404 from the 2026-10-05 release check was fixed on 2026-10-06 (SMALL-12) and production serves it.
- Roadmap: FEAT-60 to FEAT-62 for more sign-in methods; SEC-09 has the Turnstile site key.
## 2026-10-08 (community reports)

FEAT-35 (D-084), PR #78. Richard's brief: the app was missing community content. [Plan](plans/COMMUNITY_REPORTS.md).
- Tag good or bad access on the map by category, in three taps: "Add a report", what you found, Save. The pin starts at your location and can be dragged, tapped into place or moved with the arrow keys. An optional review (200 characters) and photo.
- Report pins on the map, a triangle for a problem and a circle for something good, dashed until confirmed. The map layers menu filters them: all, problems, good things, and each category.
- A report's sheet: how sure we are and why, what it means for routes, Agree or Disagree, "still there?", and "Report this report".
- Confidence that decays per category (`packages/graph/src/community.ts`). Confirmed problems close edges for the people they stop; single reports only warn, under "On this route" (`packages/router/src/community.ts`). A wheelchair route in Edinburgh goes round a confirmed missing dropped kerb, not round one report.
- Migration 0009: community reports, votes and flags, with per-person and per-network limits, rounding, and server-set fields. 21 database checks.
- With sharing off, everything works on the phone. Sharing turns on with the Supabase project ([handoff](handoff/COWORK_COMMUNITY_REPORTS.md)).
- End to end against a stand-in backend: add, move the pin by keyboard, filter, agree. The a11y check covers the new sheets and the layers menu, which now passes axe's menu rules.
- Screenshot baselines are CI's own renders (from its uploaded diffs), since cloud sessions render fonts differently. The new map button changes every screen.

## 2026-10-08 (safer spaces: research and plan)

FEAT-42 (D-085), PR #77. Docs only, from a user's request for queer and women-friendly spaces.
- Surveyed venue schemes, apps, OSM tags, lighting, night transport and crime data for Edinburgh, Scotland and the UK. Keep Safe and Ask for ANI have ended; no venue scheme publishes open data. Edinburgh's 58,819 lamp columns went into OSM in June 2026.
- Plan in `docs/plans/SAFE_SPACES.md`: lit routes, toilet filters and night buses first, for everyone; an opt-in "Out at night" layer on the phone only; partner lists later, with written agreements.
- Proposed safety rules in D-085. Added FEAT-43 to FEAT-48, RES-12 and DATA-33 to DATA-35. Sources in the data survey §12.

## 2026-10-08 (user accounts, planned)

FEAT-25 (D-083), PR #76. Docs only, nothing built.
- [plans/USER_ACCOUNTS.md](plans/USER_ACCOUNTS.md): goals and non-goals, sign-in methods and providers compared for accessibility (WCAG 2.2 SC 3.3.8, no CAPTCHA puzzles), data model, UK GDPR and special category data, threat model, reputation and moderation, carers and companions, rollout with flags, and what Richard must set up.
- Recommendation: Supabase Auth, upgrading today's anonymous id in place; email code first, then passkeys; sync encrypted on the phone; pseudonymous handles; accounts never required.
- Phases added to the roadmap as FEAT-26 to FEAT-34. Ten open questions for Richard in OPEN_ITEMS.

## 2026-10-08 (who the route is for, and the route at a glance)

FEAT-21, FEAT-22 and FEAT-23 (D-082), PR #75. From Richard's feedback on the route screen.
- "Routes are for Cherry · Powerchair, lightweight" under the destination, with the limits that shape a route and "Change". Switching re-plans and the card says what changed.
- Saved, named profiles were already there as saved devices (D-034). They now show by name and type on the route, and an unnamed one offers "Edit and name".
- The route's details: "At a glance" tiles that open their section; Getting in, Route in words, Hills and Accessible toilets shown open; What we don't know, Why this way? and Where this comes from still fold.
- "Unsure" explained on the card, and under the other ways.
- New `routingFor` and `limitsLine` in `lib/devices.ts`, tested with switching and reloading. Screenshots of the new screen in `docs/ux/feat-23/`.

## 2026-10-07 (the wait for a route)

SPEED-10, PR #69.
- Traced the wait from choosing a destination to the route with a new `perf:web --trace`, which saves a Chrome trace per run and prints busy time per thread and the busiest functions.
- The map sent the city's whole footway network to MapLibre again whenever the journey changed (the destination, your position, the route). That was seconds of main-thread serialising in Edinburgh, plus re-tiling in MapLibre's worker. `MapView` now draws the network in its own effect, only when the network, slopes or contrast change.
- `Router.alternatives` shares one edge and node cost memo across its searches: the same routes and settled counts, about a third faster.
- Edinburgh, Fast 4G with 4x CPU: 5.55 s to 2.99 s (target 3 s). Newcastle 1.80 to 1.63 s, London 1.95 to 1.62 s. Measured again on `main` after SPEED-09: Edinburgh 6.20 to 3.10 s, 0.1 s over the target. Edinburgh's map also draws 2.9 s sooner (17.2 to 14.3 s), since the network goes to MapLibre once. Numbers: `docs/perf/2026-10-07-speed-10.md`.
- SPEED-08's 0.3 to 0.7 s slowdown: the base map is still loading tiles and repainting when the route is asked for, and the network re-send competed with it. All three cities are now at or under their SPEED-01 times.
- Found: routing is now most of the wait (SPEED-15); the route request waits about 1 s for the phone's position (SPEED-16). The speed budget baseline is now about a third loose; SPEED-15 re-baselines it.

## 2026-10-07 (the base map in ranges)

SPEED-09 (D-079), PR #70.
- The base map is read in byte ranges: header, directories and the tiles in view. 234 to 430 KB of it downloads before the map draws, against 2.3 to 8.8 MB.
- Once the map has drawn and settled, the whole file downloads in the background. The service worker caches it, and answers range reads from it with the network off. Checked in Chromium: offline reload, map drawn, every range a `206` from the service worker.
- Falls back to the whole file when a host ignores Range, a range read fails, or on the base64 preview host. Vercel serves ranges with a strong ETag (checked on production).
- Map drawn on Fast 4G with 4x CPU: Edinburgh 26.9 s to 20.0 s, London 14.9 s to 9.9 s, Newcastle 11.3 s to 10.7 s. Edinburgh's remaining wait is main-thread work after the search index (SPEED-14).
- `perf:web` and the e2e server now serve byte ranges like Vercel, and `perf:web` prints what had downloaded when the map drew. Numbers and raw runs: `docs/perf/2026-10-07-speed-09.md`.
- Tests: `apps/web/test/basemap-source.test.ts`.
- Checks: typecheck, unit tests, web typecheck, build, e2e and a11y pass. Offline checked by hand in Chromium, as above.

## 2026-10-07 (saved places above the sheet)

SMALL-20 (D-081), PR #71.
- On a phone, saved place markers that sat under the half-open sheet are now framed above it, once when they load and again when the base map swaps in. Reduced motion makes it instant. Wide screens are unchanged.
- `pnpm e2e` has a third saved place about 1.1 km south of the city's start and checks that every marker's centre is a tap on the marker, not the sheet. It fails without the change.
- Chose framing over a list on the home sheet: one small effect, no new copy, and it fixes the marker itself (D-081).

## 2026-10-07 (another way, wrapped)

STAB-22, PR #73.
- The title beside each alternative route had a zero flex basis in a wrapping row, so at 320 px with 200% text it shrank to nothing and "Another" spilled out. It now has a basis of 9rem, wraps onto its own line and breaks long words.
- The route panel was 50 px wider than its box before; it is 0 now.
- The a11y check measures the route panel's sideways scroll at 200% text and fails if it is above zero. The two keyboard workarounds for "Report what's there" are gone.
- Checks: a11y passes. The check fails without the fix (50 px).

## 2026-10-07 (server fields)

SEC-17, PR #72. Security review M1 and L1.
- New migration `db/migrations/0008_server_fields.sql`. On insert into `note`, the server sets `created_at` to now, `status` to visible and `photo_status` from the photo, and moves an `observed_at` in the future back to now. A `photo_path` must be `<your id>/<note id>.jpg`, the path the app uploads to; anything else is refused. It replaces the `note_photo_pending` trigger.
- On insert into `report`, `status` is always `new` and `verified_by` empty. A report keeps the client's `created_at`, since it is when the problem was seen and nothing counts reports by it.
- Triggers, not column grants: the app sends whole rows, and a trigger still holds if a later migration grants a new column.
- Tests: `db/test/server-fields.test.sql`. 40 backdated notes now stop at 30; a note can't claim another person's photo or another note's; a report sent as `fixed` arrives `new`. Without the migration, the first check fails as the review found. The test photos in the sharing and review tests now use the app's path.
- No live database yet: the migration runs with the rest when the Supabase project is made (OPEN_ITEMS).
- Checks: typecheck, unit tests, web typecheck and the database rules pass.

## 2026-10-06 (the graph first)

SPEED-08 (D-077), PR #67.
- Load order on a cold visit: the graph and the files that join it, together; then the search index, once the graph is ready; then the base map, once the index is built (or at once if the graph fails).
- The router worker fetches buses, footways, notes, greenspace, floods and the rail network alongside the graph instead of one by one after it. That was about 2 s of Edinburgh's wait.
- Edinburgh, Fast 4G with 4x CPU: graph ready 12.9 s to 7.6 s, "Where to?" (LCP) 13.9 s to 8.8 s. The 6 s target is not met: SPEED-13 (start the graph earlier) and SPEED-06 (a binary graph) are the rest. Newcastle and London 0.4 s quicker, and no longer download Edinburgh's search index on the way to their own.
- The map draws 2.7 to 5 s later, as expected (SPEED-09). Destination to route is 0.3 to 0.7 s slower, cause not yet found (noted on SPEED-10).
- `perf:web --debug` prints when each file started and finished. Numbers and raw runs: `docs/perf/2026-10-06-speed-08.md`.
- Checks: typecheck, unit tests, web typecheck, build, e2e and a11y pass.

## 2026-10-06 (report what's there)

FEAT-03, D-076, PR #65.
- "What we don't know" has "Report what's there" under each street. The sheet asks one short question for each thing we lack (kerbs, surface, width and so on), with the street and point already filled in. One answer is enough; a note and a photo are optional.
- Saved on the phone in the reports list as `whats-there`, with the street, questions and answers. Your data counts them on their own line, and the copy and Delete everything include them.
- The router's unknowns carry a point and each missing attribute (`RouteUnknown` in `plan-types.ts`).
- Tests: `apps/web/test/reports.test.ts`, the Your data count. The e2e trip reports what's there by keyboard alone and finds it in Your data and the copy. The a11y run checks the sheet light, dark and at 320 px with 200% text. A new screenshot, `whats-there`.
- Found: at 320 px with 200% text, "Another way" spills out of its box, so the route panel is 17 px too wide and a click could scroll it sideways (STAB-22). The a11y check opens the sheet by keyboard to stay clear of it. The answer buttons move with Tab, not the arrow keys (SMALL-22).

## 2026-10-06 (saved places on the map)

SMALL-13, D-075.
- Each saved place is a labelled button on the map: a pill with a star and its name, edged in ink on the surface colour, so it reads in light, dark and the high-contrast map without relying on colour.
- Tapping or pressing one opens a card in the sheet: "Go here" and "Start from here", and Cancel. Focus moves to the card; Escape or Cancel puts it back on the marker. A tap on a marker drops no pin.
- A marker is left off where the route already marks that place (the destination, or a start you chose).
- A saved place was already a start in "Where are you starting from?" (D-073). `pnpm e2e` now checks that, and the markers by keyboard.
- Open: a marker under the half-open sheet is out of reach for a finger (SMALL-20).

## 2026-10-06 (the route sheet at large text)

STAB-18.
- The Start bar caps its button height and padding in px, so at 200% text it is 89 px tall, not 137.
- The sheet checks the text size each time it opens, not once at load, so text enlarged after load still opens it fully.
- The ground chips, the journey and destination rows and the gaps stop growing past a sensible size.
- At large text a new route scrolls its card to the top of the list. The rows above are a scroll away.
- `pnpm a11y` now fails if less than 300 px of the sheet shows above the Start bar or the card's headline is under it.

## 2026-10-06 (miles in search)

SMALL-18 (D-074), PR #64.
- The distance beside each search result uses `formatDistance` with the device's unit: yards and miles in miles mode, metres and kilometres otherwise. `PlaceSearch` takes a `unit` prop.
- The "Where are you starting from?" suggestions never showed a distance, so nothing changed there.
- Tests: `apps/web/test/search-distance.test.ts`, and an e2e step that searches in miles mode.

## 2026-10-06 (e2e ignores outside errors)

STAB-21, PR #63.
- `scripts/e2e.mjs` fails a journey on a 4xx or 5xx only when the response is from the app's own origin. Any other host prints a `WARN` line and the run carries on. An Open-Meteo 429 had failed a run.
- The icon check from SMALL-12 is unchanged. No app code touched.

## 2026-10-06 (a custom domain)

DEP-07, no code.
- `causeway.richardthedesigner.com` added to the Vercel project. The `richardthedesigner.com` zone is on Vercel DNS, so it verified at once and needed no purchase.
- Vercel login protection skips custom domains, so the app is public there. The `vercel.app` addresses still need a login.
- Checked from outside: the page, HTTPS, the icons and every security header from `vercel.json` are served.

## 2026-10-06 (miles or kilometres)

SMALL-02 (D-074), PR #56.
- Distances follow the per-device "Show speeds and distances in" choice from D-051. No second setting. The editor's buttons now read "Miles, mph" and "Kilometres, km/h".
- `formatDistance` in `@causeway/profile` is the one formatter: metres under a kilometre and kilometres above in km mode, yards under a quarter of a mile and miles above in miles mode, and full words for speech ("110 yards"). Behind it: the route card, strip and "On this route" lines, router notes and trade-offs, navigation (the plan carries its unit so what's shown and what's said agree), the elevation chart, rest and toilet intervals, battery range and the copy-as-text route.
- Heights, widths and kerbs stay metric. Distances to places in search are still metric (SMALL-18, done later).
- Tests: `packages/profile/test/distance.test.ts`, miles-mode navigation and range wording, route-text. The e2e journey switches a powerchair to miles and checks the card and the copied text. The a11y run checks the battery range in miles.
- Screenshot baselines were not rewritten: they differ on this machine even on a clean `main` (fonts), so CI decides.
## 2026-10-06 (destination first)

FEAT-20, D-073. Richard found the "Starting from?" step odd on production.
- The first screen is one "Where to?" search. Picking a destination shows From as "Your location", asks the phone where you are (never on page load) and moves focus to From. Swap works once the start is known.
- While the phone answers: "Finding where you are…", with "Choose where you're starting from". If it can't help, the app says why (location off, no fix, no location in this browser, outside the mapped area) and asks "Where are you starting from?", with the city's start suggested first.
- Privacy: live search was biased towards your position once you'd used "Your location", so Photon got it. It now gets the city's start. `pnpm e2e` shares a location near each city's start (`hereIn` in `scripts/serve-out.mjs`) and fails if a request carries it; the profile check is unchanged. A new journey checks where you start: located, swapped, location off, outside the city.
- `pnpm a11y` checks "Finding where you are" and "Where are you starting from?" light, dark and at 320 px with 200% text. `pnpm screenshots` adds `start-from`.

## 2026-10-06 (SPEED-01, measuring load)

- `pnpm perf:web` (`scripts/perf-web.mjs`): cold visits in the built app on an emulated Moto G Power, 4x CPU, Fast or Slow 4G. Reports paint times, map drawn, graph loaded, destination to route and bytes by kind, median and range per city. Own server with Vercel's headers and brotli.
- [docs/perf/2026-10.md](perf/2026-10.md): the numbers, what they say, why SPEED-06 waits, and targets (SPEED-08 to SPEED-12). No app code changed.

## 2026-10-06 (favicon and app icons)

SMALL-12.
- Every page load asked for `/favicon.ico` and got a 404. There is now one mark, a route ending in a dot, white on the accent blue.
- `apps/web/public/`: `favicon.ico` (16, 32, 48), `icon.svg` (dark mode swaps to the dark accent), `apple-touch-icon.png` (180), `icon-192/512.png` and `icon-maskable-192/512.png`. All under 13 KB. The manifest lists them.
- The maskable icons fill the square and keep the mark inside the central 80%. Redraw them with `node scripts/make-icons.mjs`.
- The CSP needed no change: icons are same-origin (`img-src 'self'`, `manifest-src 'self'`).
- `pnpm e2e` now fails on any 4xx response in a journey and checks each icon is served as an image.

## 2026-10-06 (the e2e walk by distance)

STAB-15: `scripts/e2e.mjs` only. No app code changed.
- The test runs the preview's half-second ticks in batches of 180 (about 500 m of route), where it ran ten every 50 ms. Drawing the page, not walking, was the cost: Edinburgh drew about 70 times at 400 ms each. It now draws about a dozen times.
- Edinburgh arrives in 3.4 s (it took 2 min 44 s on a 4-core box), and in 9.5 s with the CPU slowed six times (`E2E_CPU=6`, Chrome's CPU throttling). The journey prints how long the walk took.
- `E2E_ARRIVE_MS` stays as an override of the 2-minute limit.

## 2026-10-05 (the release and the docs sweep)

REV-01, docs only.
- Shipped and live on production today: #38 (Actions bumps), #42 and #44 (the release, checked in [the release check](releases/2026-10-05.md), REL-01), #48 (release check), #49 (security review), #50 (STAB-17), #55 (SEC-16, SEC-19), #51 (RES-09), #54 (Next 16, Node 24), #53 (STAB-02 screenshot tests).
- Headers confirmed live (SEC-12 done); scoring them is SEC-25, blocked on a custom domain. Branch rulesets are on (SEC-23 done).
- D-072: Glasgow, then Leeds, then cities by built-up area population (Birmingham, Liverpool, Sheffield, Manchester, Bristol).
- OPEN_ITEMS: the city question, branch protection and the MapLibre worker guess are Done; the Supabase line says no project exists yet.

## 2026-10-05 (screenshot tests)

STAB-02: `pnpm screenshots` (`scripts/screenshots.mjs`) replaces hand-checked screenshots.
- Ten screens (map, Your data, search, route, note, navigation, report, setup, device list, device editor) at 390 by 844 and 320 by 640 in light, and at 320 by 640 with text at 200% in light and dark: 40 pictures, 2.7 MB, in `tests/screenshots/`. Kept small because each change to a screen adds its picture to git history again: the map is hidden except in `map` and `route`, and the sections-open variants were dropped (they were identical, the sections sit below the fold).
- Steady by construction: every outside request is cut off so each screen shows its fallback, the clock is fixed, animations are off, navigation's preview walk is held still, the city is Edinburgh. Two runs in a row differ by at most 0.04% of pixels.
- A pixel counts as changed past 24 of 255 on any channel; a screen fails past 0.2% changed (2% for the bare map, which WebGL draws). Comparing happens in the browser, so no new dependency. `--update` rewrites the baselines; `--only=route` checks some.
- It serves and launches the browser through `scripts/serve-out.mjs`, as `pnpm a11y` and `pnpm e2e` do. CI runs it as its own step after e2e and uploads `tests/screenshots/diff/` on failure.

## 2026-10-05 (Next.js 16 and Node 24)

UPD-03 and UPD-04 (D-071), PR #54.
- Next.js 15.5.27 to 16.3.8. React stays on 19.3. Built with webpack (`--webpack`), since Turbopack can't resolve the workspace packages' `.js` specifiers. Turbopack is UPD-05.
- The export keeps its three static routes. Next 16 adds segment prefetch files (`__next.*.txt`) and `_not-found.html`. Client JavaScript is 709 KB gzipped, up from 684 KB. The CSP needs no change.
- CI and `engines` on Node 24, the current LTS. The data refresh stays on 22 (UPD-07).
- Under Node 24 the local speed budget check fails: routing is 15% to 25% slower against the yardstick. CI passes (50% limit). Re-baseline is UPD-06.

## 2026-10-05 (RES-09: where next)

Research only. No code, data or workflow changes.
- Scored 14 UK cities on reach (Census 2021 TS038 for England and Wales, Scotland's Census 2022), need, rail station usage (ORR 2024-25), open accessibility data, licence and code reuse. Report and scores: [where-next.md](research/where-next.md) and [where-next-scores.csv](research/where-next-scores.csv).
- Result: Glasgow, then Leeds, then Sheffield. Bristol, Manchester and Birmingham are within a point of Sheffield. Cardiff and Swansea score last, so DEF-09's "then Wales" isn't supported.
- Gaps: Scotland's council-level disability tables sit behind a bot check at the UK Data Service, so Dundee and Aberdeen use an estimate; Blue Badges by council exist for England only. Both are in RES-11.
- DEF-10 (Leeds) added. DEF-09 is unchanged until Richard decides (OPEN_ITEMS).

## 2026-10-05 (Supabase grants and data-refresh token)

SEC-16 and SEC-19: the critical and high findings of the [security review](reviews/security-2026-10.md), and its data-refresh token finding ([D-070](DECISIONS.md#d-070-every-grant-by-name-row-level-security-on-every-table)).
- `0007_supabase_grants.sql`: `note_public` is select only; row-level security, and no grants, on the eight graph tables; no grants on `edge_attribute_resolved` or the sequences; new objects in `public` start with no grants for `anon` and `authenticated`.
- `scripts/test-db.sh` and CI apply Supabase's default grants before the migrations (`db/test/supabase-stub.sql`). `db/test/grants.test.sql` adds 13 checks: nobody can delete or write through `note_public`, nobody can write a graph table, every table in `public` has row-level security on, new tables aren't granted. The 38 earlier checks still pass.
- The review's probes, signed out as `anon` with Supabase's grants: before, `delete from note_public` gave `DELETE 1`, `insert into area` `INSERT 0 1`, `delete from source where id = 'crowd'` `DELETE 1`, and eight tables had no row-level security. After, all three are `permission denied` and every table has it.
- Data refresh: `persist-credentials: false` on checkout, the token passed to `create-pull-request` itself, and `pip install --require-hashes -r scripts/requirements.txt` (osmium 4.3.1, duckdb 1.5.6, pyshp 3.1.6, the same versions it fetched unpinned).
- BACKEND.md: migrations up to `0007`, PostGIS in the `extensions` schema, who can do what.

## 2026-10-05 (late night)

**The map controls by keyboard** (STAB-17, D-069)
- The sheet trapped keyboard focus and hid the map from screen readers, so Tab never reached the city, layers or location buttons. vaul never passed `modal={false}` on to Radix; a pnpm patch fixes that, and the sheet no longer loops Tab inside itself.
- The city and layers menus opened behind the sheet. They now open above it, take focus, and give it back to their button.
- `pnpm a11y` checks the map controls by keyboard. Opening `<details>` in the script is now one call, which fixes a race.

## 2026-10-05 (security review)

SEC-07 and REV-02: [security review](reviews/security-2026-10.md), with a threat model. Read-only: no code changed.
- Critical, before sharing goes live: Supabase grants everything in `public` to `anon` by default, and the migrations never take it back. Signed out, anyone could delete any note through `note_public`, and write the graph tables. Shown on a local Postgres with Supabase's grants; CI's plain Postgres can't see it. SEC-16.
- Medium: a backdated `created_at` skips the 30-a-day limit, and reports can arrive already "fixed" (SEC-17); `author_key` links one person's notes across a city (SEC-18); the data refresh leaves a write token on disk while running third-party code (SEC-19, SEC-23).
- Low: photo paths, photo bucket limits, the CSP's Supabase wildcard, BACKEND.md out of date (SEC-17, SEC-18, SEC-20 to SEC-22).
- Fine: the row-level security on notes, flags, reports and the review log (all 38 database checks pass), reviewer powers, storage folders, headers, workflow pinning, `pnpm audit`, and the profile still never leaves the phone.

## 2026-10-05 (merging PR #42 into PR #44)

DEP-08: PR #44 merged with PR #42 so it lands cleanly after it. No D-number or task ID collided.
- The planner keeps both sides: #42's worker that restarts after a crash (STAB-07), and #44's UKHSA, air and river feeds (D-066) and per-feed TfL status (D-061). The area feeds run once per city, outside the worker, so a restart doesn't refetch them.
- The "Routing hit a problem and was started again" notice stayed under a second: re-planning the same journey when the new worker was ready, or when the weather came in, cleared it. Now only a different journey (from, to or device) clears it. `pnpm e2e` caught it on this branch only because the window was shorter.
- Four constants in `on-route.ts`, `osm-notes.ts` and `toiletmap.ts` are no longer exported, for #42's knip check.

## 2026-10-05 (porting the overnight build)

Richard chose main as the base; the overnight build's extras (PR #36) are ported by hand, smallest and safest first.

**On this route** (D-067, FEAT-19)
- One section under the route card, the first you can open: Blocked (closed for you, so the route went round it), Slower (works on the pavement, a station we can't confirm, a flood area, the council's setts or a narrow pavement where it adds a fifth or more for this person) and Worth knowing (unmapped stretches, lighting after dark for people who asked, TfL's station messages such as a reduced escalator service, the staff ramp, gritting in ice, mappers' notes, alerts, gusts, air, the river). Every fact says Live, Static data or Reported by people, with its source, date and end.
- Blocked comes only from what the route went round: the explanation's closures and one search as if nothing were closed, made once per plan and only when something is closed somewhere. A closure beside the route isn't listed (the overnight build's fix 8d9a917).
- The route card says only what changed the route or needs doing: a failed feed, "Goes round a closure on the way. See On this route.", or a flood area on the route. London's lift outages and the city's flood warnings are counted under "Where this comes from" only.
- It opens by itself when something is blocked or slower; the summary row says "1 blocked, 6 worth knowing" or "Nothing known". Headings per group with counts for screen readers. `pnpm a11y` checks a London route round a lift out (TfL's recorded feeds), light, dark and at 320 px with 200% text; `pnpm e2e` checks the card line, the list and the escalator message.
- "Why this way?" no longer repeats live closures, alerts, gusts, air, the river or mappers' notes. Lighting after dark, unmapped metres and boarding notes stay in both.

**Weather and health extras** (D-066, DATA-32, DATA-25 in part)
- UKHSA heat and cold alerts for London and the North East. Amber and red are said on every route with UKHSA's end date, and nudge routes for presets with a rest limit towards benches (and cover, in heat). An alert counts only in its season and before its end: the feed still lists February's cold status in October.
- Gusts from Open-Meteo, now and next hour or at the hour you leave. From 50 km/h an exposed bridge costs as much again for scooters, manual wheelchairs and lightweight powerchairs, and a route over one says so.
- Open-Meteo's times are read as UTC on every phone. They were read as local time, an hour out in summer, so a forecast hour of rain could count as already fallen.
- Air quality, pollen and UV from CAMS via Open-Meteo, only when high, area-wide.
- The Water of Leith at Murrayfield from SEPA: a line on routes using the walkway from 1.05 m. Not a flood warning.
- All fetched in parallel with the live-feed time limit; a failure is said quietly under "Where this comes from". The CSP allows the three new hosts.

**Parks and notes** (D-048 update, SMALL-15)
- A park found by name ends at its gate, not at the door of a building nearby: 26 of 119 named Edinburgh parks with gates had a fitting door within 50 m. `pnpm a11y` checks a route to The Meadows.
- OpenStreetMap notes over 3 years old with no comment, and StreetComplete's business questions, are left out (Edinburgh 27 kept, London 21). Past three, a route counts the rest: "2 more places a mapper flagged on this route".

**Toilet Map disputes and old records** (D-065, SMALL-14)
- Where OSM and the Toilet Map disagree on whether a toilet is accessible, its first fact starts "Sources differ: OpenStreetMap says accessible, the Toilet Map says not accessible", and it no longer counts on routes. 5 in Edinburgh, 1 in Newcastle.
- A record over 2 years old says "may be out of date" after any dispute, and a toilet only the Toilet Map has ranks a little lower in search when its record is old.

**Council footways and gritting** (D-062, D-063, D-064, DATA-31, DATA-22)
- `pnpm build:footways` reads both council layers in British National Grid. Asked for in WGS84, the council's server put them tens of metres off our streets (the gritting lines about 90 m west), so main's matches were often a neighbour's footway.
- Footways matched along each edge every 5 m: width the 20th percentile across both sides, setts on a quarter of the points, nothing under half the points matched. Council surfaces on pavement edges 2,556 to 12,182, widths 6,976 to 12,069.
- On streets drawn as one line, the council's pavement surface replaces OSM's carriageway surface (Richard): 7,812 edges, a different value on 3,044.
- Gritting from the council's "Gritting Routes" layer, the one its DCAT feed licenses (OGL v3, published 2021-05-27), matched only where the route runs the same way: 1,648 pavement edges (64 km). The reason in ice says "council routes from 2021".
- Both layers are dated with the council's published date; the build stops without an OGL listing or a date. The city credit carries the council's attribution.
- Every verdict on the 91 journey and preset pairs is the same; nine routes moved, the most Waverley to the Grassmarket on crutches (34.0 to 29.5 minutes).

**When TfL's feeds fail** (D-061, DATA-30)
- Lifts, line status and station disruptions are fetched apart. One failing leaves the others, and a failed feed's last good answer counts for 15 minutes after it was fetched. Before, a failure in either disruption feed dropped both and opened every closed line and station without a word.
- The route card says which couldn't be checked when the route rides a train: "Couldn't get live station disruptions from TfL. Check before you travel."
- When a closure cuts the only way, "nothing fits" names it: "No way there right now. In the way: no service on Jubilee line." It used to say the start and destination weren't joined up.
- A station message naming another step-free way in now makes the platforms unknown rather than closing them.

**Platforms and lifts** (D-058, D-068, DATA-29)
- A lift out that leaves some of a line's platforms step-free makes that line unknown, not closed, and costs a step-free user as much as a station we can't confirm. 46 of the 76 lifts whose loss changes a line are like this.
- TfL's step and gap from platform to train, per platform and in figures, are held to each person's limits: within TfL's level band (50 mm step, 85 mm gap) for everyone, beyond it against their kerb limit and a gap limit (no setting yet). Missing figures are unknown. The staff ramp costs 3 minutes and says to ask. Kilburn, Stanmore and Bond Street need the ramp for wheeled presets; nothing else changes on today's data.
- The spoken route says where TfL's level-access doors are, for step-free users ("For level access, board at the 2 centre doors on cars 5 and 6").
- `data/transit/london/network.json` rebuilt from the same feed (2026-08-03): 15 KB to 17 KB compressed.

**Honesty fixes** (D-053)
- Edinburgh council widths and surfaces are inferred: a narrow council width costs time and no longer closes a pavement.
- TfL street comments that deny a closure ("no footway closed") no longer close the pavement.
- Street Manager activities show our own words and the street, never the record's free text. Three London entries lost their "(Impact Area)"-style endings.
- Lift outages at one station count together: Canning Town lifts 1 and 3 out now cut off the Jubilee line.
- A search result's first fact may take two lines before it is cut off.

**Presets on Inclusive Mobility values** (D-054, D-055, DATA-28)
- Manual wheelchair kerb limit 2 cm to 6 mm; a dropped kerb with no measured height counts as 6 mm. Kerb limits under 1 cm read in millimetres. The rollator keeps 300 m between rests (Richard).
- "More benches" starts loosest and makes at most two searches, each with a cost limit; its search is quicker. Waverley to the Grassmarket with a walking stick now gets an offer (470 m instead of 890 m).
- `scripts/preset-outcomes.ts` records verdict, time, route and "More benches" for every journey and preset. No verdict, time or route changed.

**A speed budget** (D-056, SPEED-02)
- `pnpm test` fails if routing the acceptance journeys settles 10% more nodes, or gets 10% slower over a fixed yardstick (on CI, printed and failing only past 50%). Rest presets' "More benches" searches are timed too.
- Each city's data beside the graph stays under 400 KB compressed. Baseline and sizes: [PERF_BASELINE](plans/PERF_BASELINE.md). Re-measure with `pnpm perf:baseline`.

**Edinburgh's roadworks** (D-057, DATA-02)
- `pnpm build:srwr` reads the Scottish Road Works Register's daily export (OGL v3) and writes Edinburgh's works file; the weekly data refresh runs it. Export of 2026-10-05: 456 entries, most of them café tables (307), all in our own words and the street, never the register's text or the promoter.
- Advance notices are left out: the council's "Find and Fix" pavement repairs cover the full length of 259 streets from 15 October to June, and counted they made every acceptance journey unsure.
- Matching works to the graph uses a grid: 77 ms instead of 1.5 s on Edinburgh. Works on several parts count once in the works line.
- A live closure avoided in "Why this way?" names its source; it said "TfL, live" for every source.

**Skips, scaffolding and cranes from six months** (D-027, DATA-05)
- `pnpm build:works` reads the last six monthly activity archives and skips a month it can't read, naming it in the file's source line. The June 2026 archive is published truncated and is skipped.
- Activities starting more than five weeks ahead are left out; shapes in several parts are split; an activity closes the pavement only when its own words say so (none did). A footpath on its own is "the path".
- Rebuilt: Newcastle 51 works and 9 activities, the London zones 17 works and 6 activities.

## 2026-10-05 (night)

Recovery, time limits, speech, contrast and saved places, from the roadmap's Now list.

**The routing worker recovers** (STAB-07)
- If routing crashes or goes silent for 60 s, a fresh worker starts with the last plan, and the sheet says so. After three crashes in two minutes it offers a reload. `pnpm e2e` crashes it on purpose.

**Time limits for sharing and review** (STAB-14)
- Calls to Supabase give up after 15 s (30 s for a photo upload), with the same error as the live feeds.

**How often navigation speaks** (SMALL-03)
- Off, hazards only, or every turn. Hazards only still says when you arrive, get off or leave the route. Kept on the phone.

**A high-contrast map** (SMALL-05)
- Plain ground, roads edged in ink, black or white labels and a wider route. On by itself for the low-vision device or when the phone asks for more contrast. A switch in the layers menu.

**Saved places** (FEAT-04, D-060)
- "Save this place" on a route: home, work, or a name of your own. Saved places come first in search with a verdict, and in "Starting from?". On the phone only, and in Your data.

## 2026-10-05 (evening)

Large text, tests, copying a route, no signal and dead code, from the roadmap's Now list.

**The city name at 200% text** (STAB-13)
- The bar over the map is sized in pixels, so the city name no longer slides under the map buttons. `pnpm a11y` checks it.

**Router fuzz test** (STAB-04)
- 60 seeded random journeys per city, for four people in three kinds of weather. Every route must join up, avoid anything the person can't use, and come back the same twice.

**Copy the route as text** (SMALL-04)
- "Route in words" can be copied for a message: what it's like, what isn't known, and the steps. Never the device.
- Keyboard focus moving into the half-open sheet now opens it fully, so focus is never under the screen's edge.

**No signal** (SMALL-06, STAB-08)
- Offline, the sheet and navigation say what still works and what's paused. `pnpm e2e` cuts the network and still routes.

**Dead code** (BLOAT-02)
- `pnpm knip` runs in CI. Removed an unused component, three packages and twelve stray exports, and declared the workspace dependencies we use.

## 2026-10-05 (late afternoon)

Privacy, a refresh guard and bank holidays, from the roadmap's Now list.

**A guard on the weekly refresh** (D-033, STAB-06)
- Each count has a limit on how far it may fall. Past one, the refresh pull request opens as a draft that lists the drops, and the run fails.

**Bank holidays** (D-039, SMALL-01)
- GOV.UK's dates for England and Wales and for Scotland, bundled and refreshed weekly. On a bank holiday a place's holiday hours apply; without any, it says the hours may differ that day only.

**Your data** (D-059, SEC-06)
- One sheet says what the phone keeps, downloads it as a file, and deletes everything, including what was shared. Migration 0006 lets people delete their own reports, flags and photos.
- `pnpm e2e` downloads a copy and deletes it all; `pnpm a11y` checks the sheet, including at 200% text.

## 2026-10-05 (afternoon)

**Live feeds give up after 10 seconds** (D-052, STAB-05)
- A hung feed never failed, so its fallback never showed: "Checking lifts with TfL…" could stay for good. Every live call now has a time limit: 10 s for TfL, the Environment Agency and Open-Meteo, 6 s for live search.
- Fixed on the way: "Couldn't check the weather" flashed on every start in a remembered city, because a cancelled check was treated as a failed one.
- `pnpm e2e` now runs a London journey with every live feed hanging. The route comes, and the weather and lift lines fall back in about 11 and 13 seconds.

## 2026-10-05 (midday)

**Road speed in the device editor** (D-051, FEAT-18)
- Road scooters: "Speed on the road", 4 to 8 mph in half-mph steps. The "Your limits" row says "8 mph on roads".
- Every device: "Show speeds in: mph or km/h", for pace and road speed. Scooters start in mph, everyone else in km/h.
- `pnpm a11y` checks a road scooter's settings in both units, and at 200% text on a 320 px phone.

## 2026-10-05 (later)

**Road speed for road scooters** (D-051, FEAT-02)
- A road scooter goes at 8 mph on roads without mapped pavements, and at its own pavement pace elsewhere. Pace learning learns only the pavement pace.
- Central Edinburgh journeys get 20 to 45% quicker, and routes move onto roads (Marchmont to Leith Walk: 48% to 91% on roads).

## 2026-10-05 (late morning)

**200% text on a small phone, everywhere else** (STAB-12)
- At 320 by 640 with text at 200%, "This trip", the route's chips and sections, the start bar, navigation and the report sheet ran off the right edge. In navigation, the journey panel also covered the next instruction.
- The cause, mostly: a grid grows to fit its widest child unless told otherwise, so one long chip row stretched a whole sheet. Grids now hold their width, chip rows and section headings wrap, and fieldsets can shrink.
- Navigation's instruction and journey panel take at most half the screen each and scroll past that. Padding and icons that hold no text are in pixels, as in STAB-11.
- `pnpm a11y` now checks start, search, a route with every section open, the note sheet, navigation and the report sheet at that size, and fails if anything runs off the side or the two navigation panels overlap. It caught a list in "Why this way?" the first time it ran.
- Normal text at 390 px looks the same as before.

## 2026-10-05 (morning)

Security and stability, from the roadmap's Now list.

**TfL station toilets** (DATA-23)
- London's search and toilet layer gain the toilets TfL lists at 24 of our stations, from the station data we already load. Those past the ticket gates are marked for customers and aren't offered as stops on the way.

**Dependency audit** (D-050, SEC-04, UPD-02)
- CI fails on any high or critical advisory. The first run found a critical MapLibre hole and two high PostCSS ones.
- MapLibre 4.7.1 to 6.12.0, with its worker served from `public/maplibre/`. PostCSS lifted by an override.

**The profile never leaves the phone** (D-009, SEC-05)
- Reviewed logs, URLs, errors, sharing, notes and reports: no leak. `pnpm e2e` now fails if any request carries the device's name, type or limits.

**More end-to-end journeys** (STAB-10)
- Two devices and a switch, leaving in an hour, a route, and a note kept on the phone.
- It found a real bug: fully open, the drawer sits 6% of the screen below the bottom edge, so the last things in it (the trip settings, on a phone this size) could never scroll into view. The drawer's list now has that much padding, and scroll padding for keyboard focus.

**Large text on a small phone** (STAB-11)
- Sheets keep only the title and Close at the top; the description scrolls. Bars, icon buttons and switches are sized in pixels. The device type chips drop to one column when the text is large.
- `pnpm a11y` checks setup and the device settings at 320 by 640 with 200% text.

## 2026-10-05 (small hours)

More pilot-city data, from the roadmap's Now list.

**Ice and floods** (D-047, DATA-07)
- In ice, Edinburgh routes prefer the council's priority gritting routes and say so.
- Environment Agency flood warnings, live: a severe warning closes the paths in its area, a warning flags them, an alert is named.

**Park gates and OSM notes** (D-048, DATA-08)
- A route to a park ends at the gate nearest your way in (OS Open Greenspace), not the middle of the grass.
- Open OpenStreetMap notes about the ground near a route are shown, dated and unchecked.

**The Toilet Map** (D-049, DATA-09)
- Accessible, RADAR and opening-hours facts OSM lacks, and toilets it hasn't mapped, with when each was last checked.

**Inclusive Mobility rest distances** (D-013, DATA-10)
- Walking stick and crutches 50 m, fatigue 100 m. "More benches" still finds something useful.

**Weekly graphs** (D-033, DATA-11)
- The data refresh now rebuilds the street graphs and every layer keyed to them, and counts them in its summary.

## 2026-10-04 (late night)

Data for the pilot cities, from the roadmap's Now list.

**No scraped records** (D-028, DATA-01)
- AllThePlaces-only toilets and health services left out of the Overture merge; 29 "Changing Places" and 24 GP, dentist, hospital and pharmacy records removed from the search indexes.

**London stations, line by line** (D-020, DATA-03, DATA-04)
- TfL's station data says which lines are step-free from the street, the platform-to-train step and gap, and which lift serves what. A lift outage now closes only the lines it really cuts off.
- Line closures (by station, with TfL's dates) and plain station messages (closed, not calling, no step-free access) act on the rail graph. The route panel names a closure in force.

**Skips, scaffolding and hoardings** (D-027, DATA-05)
- Street Manager's activity archive adds obstructions on English pavements, counted as unknown.

**Edinburgh pavement widths and surfaces** (D-046, DATA-06)
- The council's Adopted Roads footways, as a separate layer joined at load. Widths known on 8,707 pavement edges, up from 1,731.

## 2026-10-04 (night)

The roadmap's next five.

**Battery range in the device editor** (D-043, FEAT-01)
- Powered chairs and scooters: "Warn me about battery range", 3 to 60 km. The route warns when a trip uses over half of it.

**Nothing on the phone lost to a change of shape** (D-044, STAB-03)
- Devices, notes and reports read through `lib/stored.ts`. Old keys are never rewritten; anything unreadable is backed up first.

**A new version is ready** (D-045, DEP-04)
- A card with Reload and Later when a new build takes over an open page. Never mid-journey.

**Security housekeeping** (SEC-02, SEC-03)
- `SECURITY.md`: report vulnerabilities privately.
- GitHub Actions pinned to commit SHAs; CI can only read the code.

## 2026-10-04 (late evening)

From the roadmap's Now list.

**Security headers** (D-041, SEC-01)
- A Content Security Policy, HSTS, no framing, a strict referrer policy and a permissions policy, from `apps/web/vercel.json`.
- The accessibility check and the new end-to-end test serve the build with the same headers and fail on anything the policy blocks.

**End-to-end journeys** (STAB-01)
- `pnpm e2e`, in CI: in each city, search, route, start, arrive and end in the built app.
- Its first run found that a city opened from last time started from Causewayside in Edinburgh. Fixed (STAB-09).

**Dependabot** (UPD-01): npm and GitHub Actions, weekly, minor and patch updates grouped.

**Fewer Vercel builds** (D-042, DEP-03): `main` and docs-only changes no longer build.

**Tidy** (BLOAT-01): the step 2 review screenshots moved from the repo root to `docs/ux/devices/`.

## 2026-10-04 (evening)

**One roadmap** (`docs/ROADMAP.md`, #31 merged with #34)
- Keeps #34's order: fill the pilot cities from the data survey, then check our guesses with real people. Keeps the read-only Google Doc copy.
- Every task now has an ID, size, priority, status and owner, across data, research, features, small features, security, stability, speed, bloat, updates, deployment, reviews and work Richard has deferred.
- `CLAUDE.md` tells every session to read it first, mark its row, and write back to it in the same pull request.

## 2026-10-04 (after midnight)

**Leaving later** (D-040)
- "Leaving" in This trip: now, in 30 min, in 1 hour, or at a time. Routes, bus waits, after dark, opening hours and the weather forecast follow it.
- Open-Meteo's hourly forecast gives the ground for a later trip, labelled as a forecast.

**Open when you get there** (D-039)
- Opening hours are read, not just shown: the destination says whether it's open when you arrive, and each accessible toilet whether it's open when you pass.
- Reads 97% of the 2,757 mapped hours; the rest are shown as mapped. A shut toilet doesn't count toward the toilet interval.

**Lit streets after dark** (D-038)
- The router now knows when it's dark, from the sun's position worked out on the device.
- After dark, the visual-impairment profile (and anyone who turns on "After dark, prefer streets that are lit") steers off unlit paths. Unmapped lighting costs a little and is named as not mapped.
- Stockbridge to Dean Village: 714 m unlit by day, 10 m after dark. The route explanation says how much isn't lit.

## 2026-10-04 (late night)

**"This trip" at the bottom; the ground leaves the top of the map** (D-036 step 8)
- Swiping the sheet up shows "This trip": getting around as, ground (Dry / Wet / Icy with the weather source), use buses, and accessible toilet spacing.
- The ground chip is gone from the top of the map; the route has the same three chips beside "Worked out for wet ground". Only the city picker and the map's own buttons stay at the top.
- That completes the device switcher plan.

**Switching device while navigating** (D-036 step 7)
- With more than one device, the navigation bar has a device button beside the arrival time. It asks "Switch device mid-journey?" (Switch to Lulu / Keep Cherry) rather than opening the list, so a mis-tap doesn't re-plan.
- Switching re-plans the rest of the journey from your location and keeps navigating.
- Fixed: pace learned on a journey went to the active device even when the route was for a device borrowed for this trip.

**Routes say who they're for, and offer another device** (D-036 step 6)
- Routes carry a "For Cherry" tag once there's more than one device (or the device is named).
- After switching device with a route on screen, the route says what changed: "9 min quicker than Cherry's route", or "Cherry had no route here."
- When nothing fits, the heading says "No route for Cherry", and the routing worker checks the other saved devices. Each one that fits gets "Lulu can do this one: 24 min · Use Lulu for this trip".
- "This trip" isn't saved: the button reads "Lulu, this trip", and it goes back to Cherry when navigation ends, the journey changes or another device is picked. Checked on Castle Esplanade, where Cherry is stopped by 10.2% on Victoria Terrace.

**First visit and Add a device** (D-036 step 5)
- With nothing saved, the device button reads "Set up" and one line above the bar says why. Routes still work meanwhile, as a manual wheelchair.
- Setup is three screens, each skippable: what do you use (the six wheeled types with a line each, everything else one tap away), what do you call it (with favourite), and the key limits. "Add a device" uses the same screens.
- After the first save, a one-time tip points at the button until "Got it".
- Cherry and Lulu no longer load by default. `?demo=devices` still starts with them when nothing is saved.
- The accessibility check now walks setup too: 0 violations, light and dark.

**Edit a device** (D-036 step 4)
- "Edit Cherry" opens a full-screen editor on a phone (a side panel on wide screens): name, favourite, type, limits, and remove.
- A blank name goes back to calling the device by its type. Changing type keeps the name.
- The four powered types each get a line saying how they differ ("Small wheels. Struggles with kerbs, setts and hills").
- Remove asks first, in the page, and isn't offered for the last device.

**One bar for search and route** (D-036 step 3)
- With a route on screen, the destination and the device button share the same bar as search, with no magnifier. The separate "Routes are for … Change" row is gone; a quiet line says what ground the routes were worked out for.
- When the field or destination would get narrower than 150 px beside the button, the bar splits: the field keeps the first line and the button goes full width under it. Checked at 320 px and 390 px with "Cherry" and with the longest label, "Manual chair + help".
- Padding: a 4 px inset all round the button, so its 12 px corners sit inside the bar's 16 px ones.

**Device button and list** (D-036 step 2)
- The chip in the search bar opens a list of saved devices, upwards: favourites first, a tick on the one in use, then Edit and Add a device. One tap switches and re-plans; "Now using Lulu" shows briefly and is read out.
- A named device's button shows its name only; an unnamed one keeps its icon and type.
- The list is drawn on the sheet's outer layer, because the sheet's scrolling body clipped it. Arrow keys, Enter and Escape work; the search list underneath no longer takes those keys.
- Edit opens today's mode sheet and Add makes an unnamed manual wheelchair, until steps 4 and 5.

**Devices behind the profile** (D-036 step 1)
- The app now routes for the active saved device; changing limits changes that device. A named device keeps its name when its type or limits change.
- Someone with settings from before devices keeps them as one unnamed device. The old profile key is still written, so an older build reads the active device.
- No visible change yet, except that the chip now says "Manual chair + help" correctly (it missed the pushed preset's new label).

**Device switcher designed and planned** (D-036, [plan](plans/DEVICES.md#build-plan-the-device-switcher-d-036))
- Search and the device button share one bar at the bottom. A named device shows its name; an unnamed type keeps its icon.
- Eight steps, each its own pull request, from devices behind the profile to a "This trip" section in the drawer. The demo seed goes when first-visit setup ships.

## 2026-10-04 (night)

**New app UI: "can I get there?" first** (D-035, commit `e2c2a1d`)
- Replaces every screen. Profile in the search bar, verdict before time, a route strip coloured by slope, the map line to match.
- Nothing fits now offers the closest point you can reach and a one-journey change to one limit (`diagnose` in the router, tested on Castle Wynd South).
- Recent places with a verdict from where you start. Navigation warns up to 300 m ahead.
- axe clean on four screens, no overflow at 200% text, light and dark. The design system: [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md); screens in [ux/v2/](ux/v2/).

**Powerchairs and scooters in two classes each, and named devices** (D-034, [plan](plans/DEVICES.md))
- From tester feedback: a lightweight powerchair manages far less than a heavy duty one, and road scooters differ from pavement scooters.
- New presets: "Powerchair, lightweight" (8% uphill, 3 cm kerbs, never cobbles) and "Mobility scooter, road" (class 3: uses streets without a pavement, no buses).
- Saved, named devices with favourites. The app starts with Cherry (lightweight powerchair, no setts or cobbles) and Lulu (pavement scooter) as a demo seed.
- The device switcher and naming screens wait for the UI update; the spec is in the plan.

## 2026-10-04 (evening)

**Crossings for blind and partially sighted people** (D-037; first committed as a second D-034)
- Crossing type, beeping lights, rotating cones, tactile paving and shared cycle paths now shape routes for the visual-impairment profile, and for anyone who turns on the new toggle.
- Directions name the cue at each crossing.
- Causewayside to Grassmarket goes from 3 uncontrolled crossings to none.

**Offline keeps up with the data** (D-023 update)
- The service worker used to cache city data permanently on first fetch, so timetables would never update. It also re-downloaded the search index and base map on every visit.
- City data is now stale-while-revalidate.
- Checked in a browser: graph, timetables, search, base map and fonts cached, then a route planned with the network off.

**Accessibility check in CI**
- `pnpm a11y` (`scripts/a11y-check.mjs`) runs axe-core against WCAG 2.2 AA in light and dark on four screens: start, search results, a route with every section open (buses, toilets, notes), and the settings sheet.
- No violations today. CI runs it on every push and pull request, so a regression fails the build.
- Axe catches about a third of WCAG issues. Screen reader and switch-access testing with real users is still needed (Phase 2 research).

**Accessible toilets on the way**
- The route lists accessible toilets within about 80 m: public toilets mapped as wheelchair accessible, and venues mapped with an accessible toilet (marked "Customers").
- Each shows Changing Places, RADAR key, fee and opening hours where mapped, and they appear as WC labels on the map.
- New setting: "Accessible toilet at least every" (don't mind, 500 m, 1 km, 2 km). The route says when its longest gap is longer than that.
- The search index now keeps the `centralkey`, `changing_places`, `fee`, `opening_hours` and `access` tags.
- Steering: when the longest gap is over your setting, a "Past more toilets" option is offered. It uses the same constrained search as benches (D-019): a toilet counts within 80 m of the path, and venue toilets from search are passed to the router. Closes #17.

**Navigation on buses and trams**
- During a ride, the off-route limit widens from 25 m to 150 m. The ride is drawn stop to stop in straight lines, but the bus follows the road, so riders were being told they were off route mid-ride.
- 350 m before your stop: "Get ready to get off. Your stop is Dean Bridge."
- Back on foot, the 25 m limit returns. Covered by a test.

**Rides drawn apart from walking:** bus, tram, Metro and train legs are dotted on the map, labelled where you board ("37", "Tram", "Metro", "Jubilee"). Walking stays a solid line, so you can see at a glance how much you push or walk. The labels follow theme changes.

**Fewer Overture duplicates** (D-028 update, #15)
- Same address plus a shared name word or the same kind of place counts as one venue.
- 483 fewer duplicates across the three cities.
- Overture categories now come from its taxonomy ("Bakery", not "Casual eatery"), mapped to OSM tags through the hierarchy.
- #15 closed.

**CI on the production branch**: CI now runs on pushes to the production branch too. Before, only `main` was tested, and the mirror's pushes don't trigger workflows.

**Weekly data refresh** (D-033, #14)
- A GitHub Actions workflow rebuilds timetables, works and the search index.
- It tests the result and opens a PR with a count table.
- The bus and works builds now work out their sample days and archive month from today's date (they were hard-coded).

**Footway islands joined** (D-032, closes #7)
- `bridgeIslands` joins small islands of footway to the street across gaps of up to 15 m, with unknown attributes.
- It skips platforms, bridges and height steps.
- 204 connectors across the three areas. Gateshead Interchange is reachable, so the Metro is useful there.

**Trams and the Tyne and Wear Metro** (D-031, commit `b3a4bf8`)
- Edinburgh Trams and the Metro come from the same open timetables as the buses, each line tagged with its mode.
- Metro stations below street level count as unknown for step-free users: Nexus has no open lift status (#13).
- Bug found while testing: walking out of Gateshead Interchange is badly connected (#7).

**Bus stops and live departures** (D-029, commit `7a2171e`)
- Shelter, seat and kerb from OSM, joined on the NaPTAN code: 815 of 842 Edinburgh stops, 147 of 159 Newcastle.
- Waits cost more without a seat (people with a rest limit) or a shelter (in rain).
- The route screen shows each bus leg's frequency and, in London, live TfL departures. Live times elsewhere: #8.

**Buses** (D-029, commit `202586b`)
- Bus Open Data Service GTFS, no key. Stops, ride times and departures per hour by day type.
- Added to the graph when a city loads.
- Wheelchair-space and scooter-permit rules, and a "Use buses" setting. The guessed numbers are tracked in #12.

**Theme switch restyles the map live** (commit `a93095e`)

**Overture places in search** (D-028, commit `6d9bbf6`)
- 7,966 Edinburgh, 2,378 Newcastle and 1,298 London places that OSM lacks.
- Never shown as accessible: they carry no access tags.
- Remaining duplicates and wrong categories: #15.

**Pavement works** (D-027, commit `900c041`)
- Street Manager monthly archive for England; TfL street disruptions live in London.
- No open feed in Scotland. Live Street Manager and the Scottish register (SRWR): #10.

**Search** (D-025, commit `7d4597e`)
- On-device index of places, addresses and postcodes, with category and access questions ("accessible toilet").
- Photon and postcodes.io top it up live.
- Whether to show OSM access tags for named venues at launch: #11.

**Base map** (D-024, commit `c5e25b5`): Protomaps extracts and fonts bundled per city, so it works offline.

**From the parallel session:** user access notes (D-026), sharing built but switched off (D-030), and screen polish. See its commits and pull requests #1, #5 and #6.

**Open actions for Richard:** free API keys (#9), Nexus lift status (#13), the SRWR request (#10), the venue access decision (#11).

**Keeping the data fresh:** every build is manual for now. Automating it is #14.

## Earlier

Phases 0 to 4 are in [PHASE0_REPORT.md](PHASE0_REPORT.md), [PHASE1_REPORT.md](PHASE1_REPORT.md), [PHASE3_REPORT.md](PHASE3_REPORT.md) and [PHASE4_REPORT.md](PHASE4_REPORT.md), and in DECISIONS D-001 to D-023.
