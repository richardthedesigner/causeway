# The proof: how often a general map's step-free route doesn't fit

WIN-01. Made by `pnpm proof` on 2026-12-31, from the committed snapshots, with no live data. 150 random trips of 300 m to 1500 m (straight line) in each area, plus the acceptance journeys. Same seed every run.

How it works. For each trip we take the route a general map's step-free option would give: walking, avoiding steps, knowing nothing else about the person. Then we check every stretch of it against each person's limits (the app's presets). A barrier is a mapped fact the person can't pass: a kerb mapped higher than they can mount, a slope measured from LiDAR steeper than their limit, a width or surface they can't use. Missing data is never counted as a barrier; it is counted apart as "not known".

Buses are left out for everyone, so this compares the ground under your feet or wheels. Trains stay in, so London's step and gap onto the train counts.

LiDAR slopes are least sure on short stretches: bridges, raised decks and building edges can read as a sudden drop. So each table also gives the share with slopes on stretches under 15 m left out.

What this does and doesn't show. It shows how often the obvious step-free way crosses ground our data says this person can't pass. It doesn't show what Google itself returns (we can't run Google's router), and it doesn't show the ground is as mapped: that needs testers (WIN-02). The presets' limits are estimates until RES-01 checks them.

How slopes are judged (D-113). A stretch is too steep when its steepest 10 m is over the person's limit. The 10 m is the standards' own scale: Approved Document M (Table 1.1) and BS 8300-1:2018 allow a 1 in 20 ramp for 10 m between landings, and 1 in 12 for only 2 m, and Inclusive Mobility (2021, section 4.3) calls 1 in 12 the absolute maximum. Two things keep LiDAR from overstating it:

- **Not sure is not a barrier (RES-13).** A reading only just over the limit is within what LiDAR can tell apart: we take 10 cm of height error between two nearby points, which is 1 point of gradient over 10 m and 2 points over 5 m. Inside that margin the stretch counts as not known, never as a barrier.
- **A change of level is not a slope (DATA-36).** Where a deck, podium, quay or retaining wall meets lower ground, the model steps from one level to the other, and a footway over it reads as a short, very steep pitch. Where the steepest 10 m is steeper than 1 in 12, climbs at least 0.5 m (one ramp flight's limit), and the 50 m of line around it has under a quarter of its gradient, we mark the stretch not known: it may be a ramp, steps or nothing. So is a bridge interpolated steeper than 1 in 12. A real steep pitch under about 12.5 m with level ground either side looks the same, so it is not known too.

The 10 cm, the 50 m and the quarter are our calibration, not a standard; testers check them (RES-14). Before these rules (2026-12-13) the manual wheelchair figures were 77% in Edinburgh, 77% in Newcastle and 66% in London. The slope limits are still each preset's estimate until RES-01, and testers should check the named streets below first (WIN-02).

## edinburgh-central (130 trips)

| Who | The step-free way crosses a barrier for them | Leaving out slopes on stretches under 15 m | Of those, Causeway finds a way that fits | Of those, no way fits and Causeway says so | Causeway's way is longer by (median) | Share of the step-free way we can't judge for them (median) | Commonest barriers |
|---|---|---|---|---|---|---|---|
| Manual wheelchair | 84 of 130 (65%) | 58% | 44 of 84 (52%) | 40 | 559 m | 67% | too steep (79), kerb too high (18), surface (13) |
| Manual wheelchair, pushed | 71 of 130 (55%) | 49% | 39 of 71 (55%) | 32 | 342 m | 68% | too steep (64), kerb too high (17), surface (13) |
| Powerchair, heavy duty | 60 of 130 (46%) | 41% | 39 of 60 (65%) | 21 | 342 m | 68% | too steep (53), kerb too high (17), surface (13) |
| Mobility scooter, pavement | 63 of 130 (48%) | 45% | 33 of 63 (52%) | 30 | 367 m | 69% | too steep (56), kerb too high (17), surface (13) |
| Rollator | 63 of 130 (48%) | 45% | 39 of 63 (62%) | 24 | 340 m | 4% | too steep (56), kerb too high (17), surface (13) |
| Pram or buggy | 46 of 130 (35%) | 30% | 37 of 46 (80%) | 9 | 218 m | 72% | too steep (38), kerb too high (17), too narrow (3) |

Named streets that stop people most often here, to check on the ground first: Gloucester Street (too steep); Volunteer's Walk (surface, too steep); Braidwood Gate (too steep, kerb too high); Gloucester Lane (too steep); Dublin Street (too steep).

## glasgow-central (146 trips)

| Who | The step-free way crosses a barrier for them | Leaving out slopes on stretches under 15 m | Of those, Causeway finds a way that fits | Of those, no way fits and Causeway says so | Causeway's way is longer by (median) | Share of the step-free way we can't judge for them (median) | Commonest barriers |
|---|---|---|---|---|---|---|---|
| Manual wheelchair | 76 of 146 (52%) | 44% | 55 of 76 (72%) | 21 | 180 m | 75% | too steep (71), kerb too high (15), surface (4) |
| Manual wheelchair, pushed | 67 of 146 (46%) | 39% | 49 of 67 (73%) | 18 | 183 m | 78% | too steep (62), kerb too high (15), surface (4) |
| Powerchair, heavy duty | 55 of 146 (38%) | 32% | 40 of 55 (73%) | 15 | 194 m | 78% | too steep (45), kerb too high (15), surface (4) |
| Mobility scooter, pavement | 61 of 146 (42%) | 36% | 46 of 61 (75%) | 15 | 213 m | 78% | too steep (51), kerb too high (15), surface (4) |
| Rollator | 60 of 146 (41%) | 34% | 49 of 60 (82%) | 11 | 88 m | 6% | too steep (51), kerb too high (15), surface (4) |
| Pram or buggy | 33 of 146 (23%) | 20% | 24 of 33 (73%) | 9 | 119 m | 78% | too steep (23), kerb too high (15) |

Named streets that stop people most often here, to check on the ground first: John Knox Street (kerb too high); Minerva Street (too steep); Dumbarton Way (too steep); Fisher Court (too steep); Hyndland Street (too steep).

## newcastle-gateshead (139 trips)

| Who | The step-free way crosses a barrier for them | Leaving out slopes on stretches under 15 m | Of those, Causeway finds a way that fits | Of those, no way fits and Causeway says so | Causeway's way is longer by (median) | Share of the step-free way we can't judge for them (median) | Commonest barriers |
|---|---|---|---|---|---|---|---|
| Manual wheelchair | 91 of 139 (65%) | 63% | 68 of 91 (75%) | 23 | 470 m | 63% | too steep (91), kerb too high (1) |
| Manual wheelchair, pushed | 64 of 139 (46%) | 41% | 55 of 64 (86%) | 9 | 305 m | 67% | too steep (64), kerb too high (1) |
| Powerchair, heavy duty | 52 of 139 (37%) | 34% | 43 of 52 (83%) | 9 | 225 m | 67% | too steep (52), kerb too high (1) |
| Mobility scooter, pavement | 57 of 139 (41%) | 35% | 48 of 57 (84%) | 9 | 381 m | 67% | too steep (57), kerb too high (1) |
| Rollator | 57 of 139 (41%) | 35% | 50 of 57 (88%) | 7 | 152 m | 10% | too steep (57), kerb too high (1) |
| Pram or buggy | 35 of 139 (25%) | 17% | 30 of 35 (86%) | 5 | 382 m | 69% | too steep (35), kerb too high (1) |

Named streets that stop people most often here, to check on the ground first: Side (too steep); Bottle Bank (too steep); Dog Bank (too steep); Pilgrim Street (too steep); Bridge Street (too steep).

## london-jubilee (120 trips)

| Who | The step-free way crosses a barrier for them | Leaving out slopes on stretches under 15 m | Of those, Causeway finds a way that fits | Of those, no way fits and Causeway says so | Causeway's way is longer by (median) | Share of the step-free way we can't judge for them (median) | Commonest barriers |
|---|---|---|---|---|---|---|---|
| Manual wheelchair | 45 of 120 (38%) | 26% | 32 of 45 (71%) | 13 | 93 m | 31% | too steep (36), kerb too high (7), surface (3) |
| Manual wheelchair, pushed | 33 of 120 (28%) | 17% | 26 of 33 (79%) | 7 | 140 m | 32% | too steep (23), kerb too high (7), surface (3) |
| Powerchair, heavy duty | 23 of 120 (19%) | 11% | 17 of 23 (74%) | 6 | 93 m | 32% | too steep (13), kerb too high (7), surface (3) |
| Mobility scooter, pavement | 27 of 120 (23%) | 11% | 20 of 27 (74%) | 7 | 194 m | 32% | too steep (17), kerb too high (7), surface (3) |
| Rollator | 27 of 120 (23%) | 11% | 23 of 27 (85%) | 4 | 85 m | 19% | too steep (17), kerb too high (7), surface (3) |
| Pram or buggy | 17 of 120 (14%) | 8% | 16 of 17 (94%) | 1 | 93 m | 31% | too steep (10), kerb too high (7) |

Named streets that stop people most often here, to check on the ground first: Mackenzie Walk (too steep); Broad Sanctuary (kerb too high); Adams Plaza (too steep); Canary Wharf Pier (too steep); Parliament Square (kerb too high).

