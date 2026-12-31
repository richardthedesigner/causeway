# Open items

What's outstanding on Causewayside: things waiting on Richard, things blocked outside the project, and guesses to check with users. Keep this up to date: add an item when it comes up, and move it to "Done" with the date when it's settled. Details live in the linked issue or decision. The order of work is in [ROADMAP.md](ROADMAP.md).

Last updated: 2026-12-31.

## Waiting on Richard

| What | Why it matters | Effort | Link |
|---|---|---|---|
| Once the iOS app is on your iPhone, try a journey with the screen locked: the voice, the lock-screen card in light and dark, the Dynamic Island, VoiceOver (FEAT-113) | Only a real phone shows whether iOS keeps the guidance going while locked | 1 hour | [D-127](DECISIONS.md) |
| Join the Apple Developer Program, then build, upload and submit the iOS app from a Mac with Xcode (WIN-12, WIN-13). Say before anything is submitted | The app is built in the repo but only the account holder can sign and submit it | US$99 a year; about 2 hours the first time | [apps/ios/README.md](../apps/ios/README.md), [D-119](DECISIONS.md) |
| Try the app installed on your own phones (FEAT-105): on Android tap "Install and keep Edinburgh"; on iPhone follow the steps on the card. Then turn on flight mode and plan a route | Only a real phone shows the install sheet and the home screen icon; the container can't | 10 minutes | FEAT-105, D-118 |
| Recruit testers to check the proof's worst streets: five wheelchair and scooter users, three blind and partially sighted users, in Edinburgh (WIN-02) | The proof's numbers rest on our data and estimated limits. Without testers we can't say we beat anyone | About 20 hours and about £840, approved 2026-12-13. Next for Richard: make the sign-up form in Google Forms from the draft, add organisations' addresses, then send the emails | [plan](plans/TESTERS.md), [materials](plans/TESTER-MATERIALS.md) |
| Look at Glasgow (open the site with `?preview`, then pick Glasgow), and later say when it opens to everyone (WIN-11) | Glasgow is built from open data but stays out of the city picker until testers back the depth (D-116). Its OSM kerbs, surfaces and lighting are thinner than Edinburgh's | 10 minutes now; a decision after WIN-02 | [GLASGOW.md](plans/GLASGOW.md) |
| Say yes or no to a public page for the proof, once testers have checked it (WIN-10) | It would be the evidence behind "better than Google" | A decision, later | [D-092](DECISIONS.md) |
| Overturn any of the design v3 defaults if you disagree: controls at the bottom, Bricolage for display, no mono section labels on v3, the moment for new results only, Undo in, measured-stretch alert out, mint measured bands, the blocked band last, no "Adds n min" ([D-088](DECISIONS.md#d-088-design-v3-the-route-moment-behind-a-flag-on-these-defaults)) | The build starts on these defaults behind a flag; changing one later is cheap | A decision, when you like | [DESIGN_V3_HANDOFF.md](handoff/DESIGN_V3_HANDOFF.md) |
| Look at design v3 across the app (open the site with `?v3`), then pass the build to Jonny for a critique (FEAT-84). Then say when it defaults on for everyone | Until then only people who open `?v3` see it | 15 minutes, then a word | [D-089](DECISIONS.md#d-089-design-v3-for-the-whole-app-build-first-jonny-critiques-after) |
| Try design v3 with VoiceOver (iPhone, Safari) and TalkBack (Android, Chrome): the moment and the unfolded way for a route that fits, one that's unsure and one that doesn't fit (STAB-27) | Only Chromium's accessibility tree and axe were checked (FEAT-69). A real screen reader is the test that counts, and it needs a phone | About 20 minutes | [ROADMAP](ROADMAP.md) STAB-27 |
| Enable more sign-in methods in Supabase Auth: email with our own sender, passkeys, then Apple and Google (FEAT-60 to FEAT-62) | Accounts (FEAT-27, FEAT-28, FEAT-33) need them. Not before the go-ahead on accounts (FEAT-26) | About 15 minutes each, Apple needs a developer account | [ROADMAP](ROADMAP.md) FEAT-60 |
| Name who checks flagged community reports and photos each week (SEC-11) | Photos stay hidden and flagged reports stay down until someone looks | A decision | [BACKEND.md](BACKEND.md) |
| Answer the user accounts plan's open questions, starting with go or wait (FEAT-26) | Accounts are planned but deferred (DEF-07). Nothing can start until the go-ahead, the choice on encrypted sync, minimum age and carer consent | A read and ten answers | [plans/USER_ACCOUNTS.md](plans/USER_ACCOUNTS.md#open-questions-for-richard), [D-083](DECISIONS.md#d-083-user-accounts-supabase-auth-upgraded-in-place-optional-forever) |
| Time the app on a real mid-range Android phone, or run it through WebPageTest (SPEED-12) | The container's numbers have an unslowed worker and a software GPU, so they are best cases | 15 minutes | [perf notes](perf/2026-10.md) |
| Sign up for free API keys: National Rail (Rail Data Marketplace, for station step-free data, DATA-38), Met Office, Mapillary, BODS, Nexus, Traveline NextBuses (live Edinburgh buses, DATA-44), Network Rail lift status by email (DATA-39) | Each unlocks a data adapter (live trains, better weather, street photos, live buses) | About 30 minutes | [#9](https://github.com/richardthedesigner/causeway/issues/9) |
| Decide whether to show OpenStreetMap access tags for named venues at public launch | Saying a named business is or isn't accessible carries reputational and legal risk | A decision | [#11](https://github.com/richardthedesigner/causeway/issues/11) |
| Apply for the live Street Manager feed | England's works data is a month old. (Scotland's roadworks register turned out to be open data, daily, no application needed: [DATA_SURVEY_UK](DATA_SURVEY_UK.md)) | An application | [#10](https://github.com/richardthedesigner/causeway/issues/10) |
| Send the licence emails in the data survey (Edinburgh and Glasgow now drafted in [ACCESS_REQUESTS.md](plans/ACCESS_REQUESTS.md), DATA-12, DATA-13): Edinburgh council (kerbs, crossings, widths, setts), Glasgow (kerbs, steps; ask data@glasgow.gov.uk, and ask about the Ordnance Survey data its steps layer is derived from), Islington and Southwark, Westminster, Canal & River Trust, Sustrans | Unlocks kerb, width and step data that OSM lacks; the data is public but has no stated licence | About ten short emails | [DATA_SURVEY_UK §7](DATA_SURVEY_UK.md#7-who-to-ask-for-richard) |
| Apply for an NHS Service Search v3 key and an Edinburgh Festivals type C key; register for Spatial Hub | Each has a long approval lead time | Three applications | [DATA_SURVEY_UK §7](DATA_SURVEY_UK.md#7-who-to-ask-for-richard) |
| Ask Nexus for Tyne and Wear Metro lift status | Without it, Metro stations reached by lift are always "unknown" for step-free users | An email | [#13](https://github.com/richardthedesigner/causeway/issues/13) |
| Decide whether chain-store websites scraped by AllThePlaces count as scraping under our rule | 348 places in search come only from AllThePlaces: mostly chain stores, parcel lockers and scout halls. Its Changing Places and NHS records are already out | A decision | ROADMAP DATA-27, [D-028](DECISIONS.md#d-028-overture-fills-search-gaps-osm-stays-the-source-of-access-facts) |
| Turn on private vulnerability reporting: Settings, then Code security | `SECURITY.md` sends people there; until it's on they have nowhere private to report | 1 minute | [ROADMAP](ROADMAP.md) SEC-14 |
| Say yes or no to the safer spaces rules (D-085), and whether to start phases 1 to 3 (lit routes, toilet filters, night buses) | A user asked for queer and women-friendly spaces. Listing venues can make them targets, so the rules come first | A decision | [SAFE_SPACES.md](plans/SAFE_SPACES.md), ROADMAP FEAT-46 |
| Send the safer spaces partnership emails: Equality Network (Rainbow Mark), Hestia (Safe Spaces), Ask for Angela CIC, Police Scotland (what replaces Keep Safe), Edinburgh council's night-time coordinator, Street Assist | No venue scheme publishes open data, so each list needs written agreement. Claude drafts them in DATA-35 | About six short emails | [SAFE_SPACES.md](plans/SAFE_SPACES.md#partnerships-worth-contacting), ROADMAP FEAT-47 |
| Score the security headers: open [securityheaders.com](https://securityheaders.com/?q=https%3A%2F%2Fcauseway.richardthedesigner.com%2F&followRedirects=on) and note the grade | The scorer refuses cloud sessions, so it needs a browser. The custom domain (DEP-07) unblocked it | 1 minute | [ROADMAP](ROADMAP.md) SEC-25 |

## Blocked outside the project

| What | Blocker | Link |
|---|---|---|
| Live bus and tram departures for Edinburgh and Newcastle | Lothian's API refuses (403), Transport for Edinburgh's open data is down (522), Nexus needs a key (401). Timetable frequencies are used meanwhile | [#8](https://github.com/richardthedesigner/causeway/issues/8) |

## Guesses to check with users (Phase 2 research)

These numbers shape routes but are our estimates, not evidence.

| What | Where |
|---|---|
| D-113's calibrations: LiDAR's height error between nearby points (10 cm), and a change of level read as under a quarter of the steepest 10 m's gradient over 50 m (RES-14) | [D-113](DECISIONS.md#d-113-slopes-in-the-proof-and-the-router-not-sure-is-not-a-barrier-and-a-change-of-level-is-not-a-slope) |
| Bus, tram and Metro costs: waits, wheelchair space taken, seats at stops | [#12](https://github.com/richardthedesigner/causeway/issues/12) |
| How much detour a crossing with no lights, a silent signal or no tactile paving is worth | [D-037](DECISIONS.md#d-037-crossings-for-people-who-cross-by-sound-and-touch) |
| How much detour an unlit street is worth after dark | [D-038](DECISIONS.md#d-038-lit-streets-after-dark) |
| Battery use: each metre climbed counted as 30 m of flat, and the demo Cherry's 12 km range | [D-043](DECISIONS.md#d-043-battery-range-is-a-warning-set-by-the-user) |
| In ice, how much an ungritted pavement costs: 100% more time on wheels, 50% on foot | [D-047](DECISIONS.md#d-047-ice-gritting-and-floods) |
| Rest distances from Inclusive Mobility (50 m with a stick or crutches, 100 m with fatigue): right for real people, given how few benches are mapped? | [D-013](DECISIONS.md#d-013-unknown-risk-weights-and-preset-thresholds-are-placeholders) |
| A manual wheelchair held to 6 mm kerbs, with every unmeasured dropped kerb taken as 6 mm: right for real chairs and real kerbs? | [D-054](DECISIONS.md#d-054-presets-on-inclusive-mobility-values-kerbs-credit-and-more-benches) |
| Road scooters: 8 mph on every road without a mapped pavement, and whether riders want those road routes at all (RES-10) | [D-051](DECISIONS.md#d-051-road-scooters-go-at-road-speed-on-roads) |
| "On this route": the council's setts or narrow pavement listed as Slower from a fifth more time on a stretch; three mappers' notes before counting the rest | [D-067](DECISIONS.md#d-067-more-data-same-calm) |
| Weather and health nudges: gusts from 50 km/h double an exposed bridge for scooters and light chairs; in an amber or red alert, a quarter more of the rest cost and 5% more in the sun; the Water of Leith worth a line from 1.05 m at Murrayfield | [D-066](DECISIONS.md#d-066-heat-and-cold-alerts-gusts-air-quality-and-the-water-of-leith) |
| Boarding with the staff ramp: 3 minutes to find staff and get the ramp | [D-068](DECISIONS.md#d-068-boarding-the-train-against-each-persons-limits) |
| Screen reader and switch-access testing: axe only catches about a third of WCAG issues | [BUILD_LOG](BUILD_LOG.md) |

## Known gaps

- SPT's reuse terms for the Glasgow Subway station facts we keep (in our words): to confirm ([D-123](DECISIONS.md#d-123-the-glasgow-subway-from-the-bus-timetable-with-spts-station-access)).
- The Subway's lifts at Govan and St Enoch are "to assist those with mobility issues": whether that means staff help is needed is to confirm (D-123).
- Lamp reach of 25 m and the 80% rule are our calibration from BS 5489-1; check on the ground (D-122).
- CAPTCHA protection is off in Supabase until the app sends a Turnstile token (SEC-09). Until then, scripted anonymous accounts can still vote and flag.
- Community report confidence (confirmed at three fresh voices, half-lives from 5 days to 5 years) and the routing penalties are our guesses. Check with testers and real use (FEAT-41, D-084).
- The per-network limit for community reports reads the address from the headers Supabase passes on. Check on the real project that `request.headers` carries `x-forwarded-for` or `cf-connecting-ip`; if not, only the per-person limits apply ([D-084](DECISIONS.md#d-084-community-reports-categories-votes-and-confidence-that-decays)).
- The profile has a gap limit for boarding trains (`maxGapMm`), but no setting in the app: everyone gets TfL's 85 mm level band. Add a setting once research says people want one ([D-068](DECISIONS.md#d-068-boarding-the-train-against-each-persons-limits)).
- TfL's level-access doors are in the spoken route only, not on the visual route card ([D-068](DECISIONS.md#d-068-boarding-the-train-against-each-persons-limits)).
- When someone deletes everything, a photo a reviewer had approved stays in the public bucket (hidden, as its note is gone) until a reviewer removes it. Worth a weekly clean-up step for the reviewer, or a server job, once sharing is on ([D-059](DECISIONS.md#d-059-your-data-a-copy-and-delete-everything)).
- Weather beyond 48 hours ahead falls back to today's ([D-040](DECISIONS.md#d-040-leaving-later)).
- The speed budget's timing checks hold 10% off CI. On a busy machine they can fail when nothing changed; run the test again before looking for a cause. A data refresh that rebuilds a graph can trip the settled-node check: re-baseline on purpose ([D-056](DECISIONS.md#d-056-a-speed-budget-the-tests-enforce), ROADMAP SPEED-07).
- The Scottish Road Works Register is daily, but the data refresh is weekly, so new Edinburgh works can be up to a week late ([D-057](DECISIONS.md#d-057-edinburghs-works-from-the-scottish-road-works-register)).
- Street Manager's June 2026 activity archive is published truncated, so the build skips it; activities created or last changed only in June are missing until a later event brings them back ([D-027](DECISIONS.md#d-027-live-and-third-party-data-come-in-through-adapters)).
- Whether a register entry closes the pavement is read from its free text. Check a sample of Edinburgh road closures on the ground or with testers (D-057).
- Edinburgh's pavement gritting routes were last published in 2021. The route says so; check with the council whether they still hold before winter ([D-064](DECISIONS.md#d-064-gritting-routes-from-the-councils-licensed-layer-matched-by-direction-dated-2021)).
- UKHSA can issue a heat or cold alert outside its core season (heat June to September, cold November to March). We don't count one then, so an early or late alert is missed. Check how often it happens before relying on the season ([D-066](DECISIONS.md#d-066-heat-and-cold-alerts-gusts-air-quality-and-the-water-of-leith)).
- Toilet Map records over 2 years old still count on routes as stops; they only say they may be out of date. Whether they should count less is for research ([D-065](DECISIONS.md#d-065-when-osm-and-the-toilet-map-disagree-and-when-a-record-is-old)).

## Deferred by Richard

Not now, on purpose: a phone app, whole cities, app accounts. The reports backend came back on 2026-10-08 with community reports (FEAT-35). Accounts are now planned ([plans/USER_ACCOUNTS.md](plans/USER_ACCOUNTS.md), D-083) but stay deferred until Richard says go.

## Done

- 2026-12-15: no Defra account needed for England's terrain. The EA's 5 km LiDAR DTM tiles download openly, so the refresh uses those (DATA-54, D-117).
- 2026-12-15: Richard let GitHub Actions open pull requests. The weekly data refresh opened #133, which is merged (DATA-51, #14).
- 2026-12-14: Richard said OK to using the GLA's Cool Spaces with no stated licence, credited to the Greater London Authority (D-099, DATA-45).
- 2026-12-14: the data refresh was run by hand, from this project's session: sessions can start workflows after all. It built every source but failed its app check and opened no PR; DATA-51 fixes the refresh, DATA-52 the tests ([run](https://github.com/richardthedesigner/causeway/actions/runs/49189597035), #14).
- 2026-12-13: Richard chose the ribbon for v3 navigation; the card layout is deleted (D-091, FEAT-87, PR #107).
- 2026-12-12: Richard chose to build v3 for the whole app now and have Jonny critique the build, instead of waiting for Jonny's handoff (D-089, FEAT-80).
- 2026-11-24: Richard watched the v3 design review on PR #97 and approved the route result as built. The flag stays off by default until the whole app is in v3 (FEAT-80).
- 2026-10-09: the Causeway Supabase project exists (`rlcppigbsggjrhkvexmb`, London) with migrations 0001 to 0010, anonymous sign-ins and the two Vercel variables. The Turnstile site key is noted on SEC-09; CAPTCHA protection stays off until the app sends a token.
- 2026-10-08: the community reports plan landed (FEAT-35, D-084) and meets the accounts plan's contract (D-083): the Supabase anonymous user id is the contributor id, it is never shown, votes are one per contributor per report (primary key), and every vote and report carries a weight the scoring multiplies by. The weight is 1 until `contributor_weight()` exists; then the public view returns it and the thresholds are recalibrated ([plan](plans/COMMUNITY_REPORTS.md#identity-working-now-accounts-later)).
- 2026-10-08: Richard asked for community content: public reports by category with votes and decaying confidence (FEAT-35, [D-084](DECISIONS.md#d-084-community-reports-categories-votes-and-confidence-that-decays)). That takes the reports backend (DEF-04) and crowd verification (DEF-06) off the deferred list.
- 2026-10-08: DEP-01. Richard set Vercel's production branch to `main`; GitHub's default branch is `main`. Still open for Richard: lift the no-deletion rule on `claude/sleepy-johnson-mavbrs` so the old branch can be deleted, and point the production-branch protection at `main` only.
- 2026-10-05: Richard chose the next cities: Glasgow, then Leeds, then by built-up area population without asking again ([D-072](DECISIONS.md#d-072-which-city-next), ROADMAP DEF-09, DEF-10).
- 2026-10-05: branch protection is on. `main` takes no deletion or force push, needs a PR, and requires `check` and `migrations`. The production branch takes no deletion or force push; it can't require PRs until DEP-01, because the mirror pushes to it (ROADMAP SEC-23).
- 2026-10-05: the MapLibre worker guess is settled. Vercel serves `/maplibre/6.12.0/maplibre-gl-worker.mjs` as JavaScript and the map draws on production ([D-050](DECISIONS.md#d-050-dependency-audit-in-ci-and-maplibre-6)).
- 2026-10-05: the migrations can run on Supabase (BACKEND.md step 3). `0007_supabase_grants.sql` takes back Supabase's default grants, so nobody signed out can delete notes or write the graph tables. Run all seven in one go (SEC-16, [D-070](DECISIONS.md#d-070-every-grant-by-name-row-level-security-on-every-table)).
- 2026-10-05: TfL's informational station messages (a reduced escalator service) are shown, under Worth knowing in "On this route" on routes through the station ([D-067](DECISIONS.md#d-067-more-data-same-calm)).
- 2026-10-05: the weather and health lines (alerts, gusts, air, the Water of Leith) moved from "Why this way?" into "On this route", with their source and time ([D-067](DECISIONS.md#d-067-more-data-same-calm)).
- 2026-10-05: Open-Meteo's times were read as the phone's local time, an hour out in British Summer Time. Now read as UTC everywhere, with a test ([D-066](DECISIONS.md#d-066-heat-and-cold-alerts-gusts-air-quality-and-the-water-of-leith)).
- 2026-10-05: an ended UKHSA alert no longer counts: past its end date or outside its season, it's ignored (the overnight build's follow-up #4, [D-066](DECISIONS.md#d-066-heat-and-cold-alerts-gusts-air-quality-and-the-water-of-leith)).
- 2026-10-05: Edinburgh council's pavement surface wins over OSM on streets drawn as one line, where OSM only has the carriageway's surface. Richard's call (ROADMAP DATA-22, [D-063](DECISIONS.md#d-063-on-a-street-drawn-as-one-line-the-councils-pavement-surface-beats-the-carriageways)).
- 2026-10-05: Edinburgh's roadworks from the Scottish Road Works Register: the site answers from the cloud container now, and `pnpm build:srwr` builds them (ROADMAP DATA-02, [D-057](DECISIONS.md#d-057-edinburghs-works-from-the-scottish-road-works-register)).
- 2026-10-05: North Bridge is passable on foot (Richard). The register records it as a road closure since 2018; D-057 keeps it open to people on foot, as works on the pavement.
- 2026-10-05: the rollator keeps 300 m between rests, not Inclusive Mobility's 50 m for stick users: it has a seat. Richard's call ([D-054](DECISIONS.md#d-054-presets-on-inclusive-mobility-values-kerbs-credit-and-more-benches), ROADMAP DATA-28).
- 2026-10-05: presets follow Inclusive Mobility's kerbs, as Richard decided: manual wheelchair 6 mm ([D-054](DECISIONS.md#d-054-presets-on-inclusive-mobility-values-kerbs-credit-and-more-benches)).
- 2026-10-05: opening hours now know bank holidays (SMALL-01, [D-039](DECISIONS.md#d-039-open-when-you-get-there)).
- 2026-10-04: the scraped Changing Places toilets and NHS records are out of the search indexes and filtered from future builds (ROADMAP DATA-01, PR #33).
- 2026-10-04: the stray `step2-*.png` screenshots moved to `docs/ux/devices/` (ROADMAP BLOAT-01).
