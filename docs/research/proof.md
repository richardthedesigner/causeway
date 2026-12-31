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

## edinburgh-central (123 trips)

| Who | The step-free way crosses a barrier for them | Leaving out slopes on stretches under 15 m | Of those, Causeway finds a way that fits | Of those, no way fits and Causeway says so | Causeway's way is longer by (median) | Share of the step-free way we can't judge for them (median) | Commonest barriers |
|---|---|---|---|---|---|---|---|
| Manual wheelchair | 76 of 123 (62%) | 56% | 43 of 76 (57%) | 33 | 422 m | 66% | too steep (74), kerb too high (10), surface (10) |
| Manual wheelchair, pushed | 68 of 123 (55%) | 48% | 38 of 68 (56%) | 30 | 415 m | 68% | too steep (64), kerb too high (10), surface (10) |
| Powerchair, heavy duty | 53 of 123 (43%) | 37% | 29 of 53 (55%) | 24 | 274 m | 68% | too steep (49), kerb too high (10), surface (10) |
| Mobility scooter, pavement | 58 of 123 (47%) | 41% | 28 of 58 (48%) | 30 | 274 m | 67% | too steep (52), kerb too high (10), surface (10) |
| Rollator | 56 of 123 (46%) | 39% | 32 of 56 (57%) | 24 | 292 m | 2% | too steep (52), kerb too high (10), surface (10) |
| Pram or buggy | 37 of 123 (30%) | 23% | 25 of 37 (68%) | 12 | 286 m | 69% | too steep (31), kerb too high (10) |

Named streets that stop people most often here, to check on the ground first: Gloucester Street (too steep); Fleshmarket Close (too steep); Volunteer's Walk (too steep, surface); James' Court (too steep); Cockburn Street (kerb too high).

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

## newcastle-gateshead (143 trips)

| Who | The step-free way crosses a barrier for them | Leaving out slopes on stretches under 15 m | Of those, Causeway finds a way that fits | Of those, no way fits and Causeway says so | Causeway's way is longer by (median) | Share of the step-free way we can't judge for them (median) | Commonest barriers |
|---|---|---|---|---|---|---|---|
| Manual wheelchair | 92 of 143 (64%) | 59% | 63 of 92 (68%) | 29 | 635 m | 66% | too steep (92), kerb too high (1) |
| Manual wheelchair, pushed | 69 of 143 (48%) | 45% | 50 of 69 (72%) | 19 | 411 m | 68% | too steep (68), kerb too high (1) |
| Powerchair, heavy duty | 56 of 143 (39%) | 37% | 41 of 56 (73%) | 15 | 386 m | 68% | too steep (55), kerb too high (1) |
| Mobility scooter, pavement | 61 of 143 (43%) | 38% | 42 of 61 (69%) | 19 | 388 m | 68% | too steep (60), kerb too high (1) |
| Rollator | 61 of 143 (43%) | 38% | 44 of 61 (72%) | 17 | 103 m | 10% | too steep (60), kerb too high (1) |
| Pram or buggy | 43 of 143 (30%) | 22% | 35 of 43 (81%) | 8 | 271 m | 71% | too steep (42), kerb too high (1) |

Named streets that stop people most often here, to check on the ground first: Side (too steep); Bottle Bank (too steep); Dog Bank (too steep); Bridge Street (too steep); Pilgrim Street (too steep).

## london-jubilee (119 trips)

| Who | The step-free way crosses a barrier for them | Leaving out slopes on stretches under 15 m | Of those, Causeway finds a way that fits | Of those, no way fits and Causeway says so | Causeway's way is longer by (median) | Share of the step-free way we can't judge for them (median) | Commonest barriers |
|---|---|---|---|---|---|---|---|
| Manual wheelchair | 40 of 119 (34%) | 23% | 27 of 40 (68%) | 13 | 76 m | 30% | too steep (32), kerb too high (7), surface (2) |
| Manual wheelchair, pushed | 31 of 119 (26%) | 16% | 23 of 31 (74%) | 8 | 75 m | 30% | too steep (22), kerb too high (7), surface (2) |
| Powerchair, heavy duty | 21 of 119 (18%) | 11% | 13 of 21 (62%) | 8 | 93 m | 30% | too steep (12), kerb too high (7), surface (2) |
| Mobility scooter, pavement | 25 of 119 (21%) | 11% | 17 of 25 (68%) | 8 | 109 m | 30% | too steep (16), kerb too high (7), surface (2) |
| Rollator | 25 of 119 (21%) | 11% | 21 of 25 (84%) | 4 | 62 m | 16% | too steep (16), kerb too high (7), surface (2) |
| Pram or buggy | 15 of 119 (13%) | 8% | 11 of 15 (73%) | 4 | 75 m | 30% | too steep (8), kerb too high (7) |

Named streets that stop people most often here, to check on the ground first: Broad Sanctuary (kerb too high); Mackenzie Walk (too steep); Adams Plaza (too steep); Canary Wharf Pier (too steep); Parliament Square (kerb too high).

