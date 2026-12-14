# The proof: how often a general map's step-free route doesn't fit

WIN-01. Made by `pnpm proof` on 2026-12-14, from the committed snapshots, with no live data. 150 random trips of 300 m to 1500 m (straight line) in each area, plus the acceptance journeys. Same seed every run.

How it works. For each trip we take the route a general map's step-free option would give: walking, avoiding steps, knowing nothing else about the person. Then we check every stretch of it against each person's limits (the app's presets). A barrier is a mapped fact the person can't pass: a kerb mapped higher than they can mount, a slope measured from LiDAR steeper than their limit, a width or surface they can't use. Missing data is never counted as a barrier; it is counted apart as "not known".

Buses are left out for everyone, so this compares the ground under your feet or wheels. Trains stay in, so London's step and gap onto the train counts.

LiDAR slopes are least sure on short stretches: bridges, raised decks and building edges can read as a sudden drop. So each table also gives the share with slopes on stretches under 15 m left out.

What this does and doesn't show. It shows how often the obvious step-free way crosses ground our data says this person can't pass. It doesn't show what Google itself returns (we can't run Google's router), and it doesn't show the ground is as mapped: that needs testers (WIN-02). The presets' limits are estimates until RES-01 checks them.

How slopes are judged (D-113). A stretch is too steep when its steepest 10 m is over the person's limit. The 10 m is the standards' own scale: Approved Document M (Table 1.1) and BS 8300-1:2018 allow a 1 in 20 ramp for 10 m between landings, and 1 in 12 for only 2 m, and Inclusive Mobility (2021, section 4.3) calls 1 in 12 the absolute maximum. Two things keep LiDAR from overstating it:

- **Not sure is not a barrier (RES-13).** A reading only just over the limit is within what LiDAR can tell apart: we take 10 cm of height error between two nearby points, which is 1 point of gradient over 10 m and 2 points over 5 m. Inside that margin the stretch counts as not known, never as a barrier.
- **A change of level is not a slope (DATA-36).** Where a deck, podium, quay or retaining wall meets lower ground, the model steps from one level to the other, and a footway over it reads as a short, very steep pitch. Where the steepest 10 m is steeper than 1 in 12, climbs at least 0.5 m (one ramp flight's limit), and the 50 m of line around it has under a quarter of its gradient, we mark the stretch not known: it may be a ramp, steps or nothing. So is a bridge interpolated steeper than 1 in 12. A real steep pitch under about 12.5 m with level ground either side looks the same, so it is not known too.

The 10 cm, the 50 m and the quarter are our calibration, not a standard; testers check them (RES-14). Before these rules (2026-12-13) the manual wheelchair figures were 77% in Edinburgh, 77% in Newcastle and 66% in London. The slope limits are still each preset's estimate until RES-01, and testers should check the named streets below first (WIN-02).

## edinburgh-central (138 trips)

| Who | The step-free way crosses a barrier for them | Leaving out slopes on stretches under 15 m | Of those, Causeway finds a way that fits | Of those, no way fits and Causeway says so | Causeway's way is longer by (median) | Share of the step-free way we can't judge for them (median) | Commonest barriers |
|---|---|---|---|---|---|---|---|
| Manual wheelchair | 88 of 138 (64%) | 61% | 51 of 88 (58%) | 37 | 405 m | 68% | too steep (76), surface (19), kerb too high (18) |
| Manual wheelchair, pushed | 73 of 138 (53%) | 47% | 40 of 73 (55%) | 33 | 315 m | 69% | too steep (61), surface (19), kerb too high (18) |
| Powerchair, heavy duty | 65 of 138 (47%) | 41% | 38 of 65 (58%) | 27 | 331 m | 70% | too steep (50), surface (20), kerb too high (18) |
| Mobility scooter, pavement | 68 of 138 (49%) | 43% | 37 of 68 (54%) | 31 | 183 m | 69% | too steep (55), surface (20), kerb too high (18) |
| Rollator | 67 of 138 (49%) | 42% | 40 of 67 (60%) | 27 | 238 m | 3% | too steep (55), surface (20), kerb too high (18) |
| Pram or buggy | 48 of 138 (35%) | 28% | 37 of 48 (77%) | 11 | 231 m | 69% | too steep (37), kerb too high (18), too narrow (1) |

Named streets that stop people most often here, to check on the ground first: Piper's Walk (too steep, surface); Volunteer's Walk (surface, too steep); Gloucester Street (too steep); The Dry Dam (too steep); Reid's Close (too steep, kerb too high).

## glasgow-central (137 trips)

| Who | The step-free way crosses a barrier for them | Leaving out slopes on stretches under 15 m | Of those, Causeway finds a way that fits | Of those, no way fits and Causeway says so | Causeway's way is longer by (median) | Share of the step-free way we can't judge for them (median) | Commonest barriers |
|---|---|---|---|---|---|---|---|
| Manual wheelchair | 63 of 137 (46%) | 39% | 45 of 63 (71%) | 18 | 217 m | 70% | too steep (62), surface (3), kerb too high (3) |
| Manual wheelchair, pushed | 53 of 137 (39%) | 33% | 38 of 53 (72%) | 15 | 189 m | 70% | too steep (51), surface (3), kerb too high (3) |
| Powerchair, heavy duty | 45 of 137 (33%) | 27% | 31 of 45 (69%) | 14 | 177 m | 68% | too steep (42), surface (4), kerb too high (3) |
| Mobility scooter, pavement | 49 of 137 (36%) | 30% | 35 of 49 (71%) | 14 | 189 m | 70% | too steep (47), surface (3), kerb too high (3) |
| Rollator | 49 of 137 (36%) | 30% | 38 of 49 (78%) | 11 | 123 m | 3% | too steep (47), surface (3), kerb too high (3) |
| Pram or buggy | 17 of 137 (12%) | 10% | 14 of 17 (82%) | 3 | 65 m | 70% | too steep (15), kerb too high (3) |

Named streets that stop people most often here, to check on the ground first: Gardner Street (too steep); Pitt Street (too steep); John Street (too steep); Dalhousie Street (too steep); West Campbell Street (kerb too high, too steep).

## newcastle-gateshead (141 trips)

| Who | The step-free way crosses a barrier for them | Leaving out slopes on stretches under 15 m | Of those, Causeway finds a way that fits | Of those, no way fits and Causeway says so | Causeway's way is longer by (median) | Share of the step-free way we can't judge for them (median) | Commonest barriers |
|---|---|---|---|---|---|---|---|
| Manual wheelchair | 100 of 141 (71%) | 70% | 72 of 100 (72%) | 28 | 562 m | 64% | too steep (100) |
| Manual wheelchair, pushed | 78 of 141 (55%) | 52% | 60 of 78 (77%) | 18 | 350 m | 65% | too steep (78) |
| Powerchair, heavy duty | 65 of 141 (46%) | 43% | 50 of 65 (77%) | 15 | 322 m | 66% | too steep (65) |
| Mobility scooter, pavement | 72 of 141 (51%) | 47% | 55 of 72 (76%) | 17 | 322 m | 65% | too steep (70), too narrow (2) |
| Rollator | 70 of 141 (50%) | 45% | 56 of 70 (80%) | 14 | 102 m | 11% | too steep (70) |
| Pram or buggy | 44 of 141 (31%) | 23% | 34 of 44 (77%) | 10 | 196 m | 67% | too steep (44) |

Named streets that stop people most often here, to check on the ground first: Side (too steep); Dog Bank (too steep); Pilgrim Street (too steep); Akenside Hill (too steep); Bridge Street (too steep).

## london-jubilee (114 trips)

| Who | The step-free way crosses a barrier for them | Leaving out slopes on stretches under 15 m | Of those, Causeway finds a way that fits | Of those, no way fits and Causeway says so | Causeway's way is longer by (median) | Share of the step-free way we can't judge for them (median) | Commonest barriers |
|---|---|---|---|---|---|---|---|
| Manual wheelchair | 38 of 114 (33%) | 27% | 31 of 38 (82%) | 7 | 188 m | 30% | too steep (34), kerb too high (4), surface (1) |
| Manual wheelchair, pushed | 26 of 114 (23%) | 15% | 21 of 26 (81%) | 5 | 103 m | 29% | too steep (22), kerb too high (4), surface (1) |
| Powerchair, heavy duty | 15 of 114 (13%) | 8% | 10 of 15 (67%) | 5 | 59 m | 30% | too steep (11), kerb too high (4), surface (1) |
| Mobility scooter, pavement | 18 of 114 (16%) | 8% | 13 of 18 (72%) | 5 | 118 m | 30% | too steep (14), kerb too high (4), surface (1) |
| Rollator | 18 of 114 (16%) | 8% | 15 of 18 (83%) | 3 | 59 m | 17% | too steep (14), kerb too high (4), surface (1) |
| Pram or buggy | 9 of 114 (8%) | 5% | 7 of 9 (78%) | 2 | 59 m | 29% | too steep (5), kerb too high (4) |

Named streets that stop people most often here, to check on the ground first: North Dockside (too steep); Mackenzie Walk (too steep); Adams Plaza (too steep); Broad Sanctuary (kerb too high); Parliament Square (kerb too high).

