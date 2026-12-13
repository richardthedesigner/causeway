# The proof: how often a general map's step-free route doesn't fit

WIN-01. Made by `pnpm proof` on 2026-12-13, from the committed snapshots, with no live data. 150 random trips of 300 m to 1500 m (straight line) in each area, plus the acceptance journeys. Same seed every run.

How it works. For each trip we take the route a general map's step-free option would give: walking, avoiding steps, knowing nothing else about the person. Then we check every stretch of it against each person's limits (the app's presets). A barrier is a mapped fact the person can't pass: a kerb mapped higher than they can mount, a slope measured from LiDAR steeper than their limit, a width or surface they can't use. Missing data is never counted as a barrier; it is counted apart as "not known".

Buses are left out for everyone, so this compares the ground under your feet or wheels. Trains stay in, so London's step and gap onto the train counts.

LiDAR slopes are least sure on short stretches: bridges, raised decks and building edges can read as a sudden drop. So each table also gives the share with slopes on stretches under 15 m left out.

What this does and doesn't show. It shows how often the obvious step-free way crosses ground our data says this person can't pass. It doesn't show what Google itself returns (we can't run Google's router), and it doesn't show the ground is as mapped: that needs testers (WIN-02). The presets' limits are estimates until RES-01 checks them.

Read the numbers with doubt. They are high, and two things in our data could make them too high: LiDAR on ground with more than one level (Canary Wharf's podium reads Upper Bank Street as 26% downhill), and the router's rule that the steepest 10 m of a stretch decides whether it passes. The slope limits follow Inclusive Mobility (a 1 in 12 ramp is 8.3%), but they are still each preset's estimate. Testers should check the named streets below first (WIN-02).

## edinburgh-central (138 trips)

| Who | The step-free way crosses a barrier for them | Leaving out slopes on stretches under 15 m | Of those, Causeway finds a way that fits | Of those, no way fits and Causeway says so | Causeway's way is longer by (median) | Share of the step-free way we can't judge for them (median) | Commonest barriers |
|---|---|---|---|---|---|---|---|
| Manual wheelchair | 106 of 138 (77%) | 71% | 59 of 106 (56%) | 47 | 487 m | 64% | too steep (97), surface (19), kerb too high (18) |
| Manual wheelchair, pushed | 85 of 138 (62%) | 57% | 46 of 85 (54%) | 39 | 372 m | 66% | too steep (73), surface (19), kerb too high (18) |
| Powerchair, heavy duty | 78 of 138 (57%) | 49% | 48 of 78 (62%) | 30 | 323 m | 66% | too steep (64), surface (19), kerb too high (18) |
| Mobility scooter, pavement | 78 of 138 (57%) | 50% | 40 of 78 (51%) | 38 | 301 m | 66% | too steep (66), surface (19), kerb too high (18) |
| Rollator | 78 of 138 (57%) | 50% | 40 of 78 (51%) | 38 | 266 m | 2% | too steep (66), surface (19), kerb too high (18) |
| Pram or buggy | 54 of 138 (39%) | 30% | 41 of 54 (76%) | 13 | 228 m | 69% | too steep (45), kerb too high (18), too narrow (1) |

Named streets that stop people most often here, to check on the ground first: Piper's Walk (too steep, surface); Volunteer's Walk (surface, too steep); Gloucester Street (too steep); Robertson's Close (too steep); Reid's Close (too steep, kerb too high).

## newcastle-gateshead (141 trips)

| Who | The step-free way crosses a barrier for them | Leaving out slopes on stretches under 15 m | Of those, Causeway finds a way that fits | Of those, no way fits and Causeway says so | Causeway's way is longer by (median) | Share of the step-free way we can't judge for them (median) | Commonest barriers |
|---|---|---|---|---|---|---|---|
| Manual wheelchair | 108 of 141 (77%) | 75% | 66 of 108 (61%) | 42 | 668 m | 60% | too steep (108) |
| Manual wheelchair, pushed | 97 of 141 (69%) | 67% | 65 of 97 (67%) | 32 | 468 m | 62% | too steep (97) |
| Powerchair, heavy duty | 83 of 141 (59%) | 54% | 61 of 83 (73%) | 22 | 350 m | 64% | too steep (83) |
| Mobility scooter, pavement | 92 of 141 (65%) | 62% | 62 of 92 (67%) | 30 | 390 m | 63% | too steep (90), too narrow (2) |
| Rollator | 90 of 141 (64%) | 61% | 67 of 90 (74%) | 23 | 230 m | 5% | too steep (90) |
| Pram or buggy | 62 of 141 (44%) | 42% | 46 of 62 (74%) | 16 | 235 m | 65% | too steep (62) |

Named streets that stop people most often here, to check on the ground first: Side (too steep); Argyle Street (too steep); Dog Bank (too steep); Cowgate (too steep); Pilgrim Street (too steep).

## london-jubilee (114 trips)

| Who | The step-free way crosses a barrier for them | Leaving out slopes on stretches under 15 m | Of those, Causeway finds a way that fits | Of those, no way fits and Causeway says so | Causeway's way is longer by (median) | Share of the step-free way we can't judge for them (median) | Commonest barriers |
|---|---|---|---|---|---|---|---|
| Manual wheelchair | 75 of 114 (66%) | 59% | 62 of 75 (83%) | 13 | 231 m | 25% | too steep (72), kerb too high (4), surface (1) |
| Manual wheelchair, pushed | 69 of 114 (61%) | 53% | 58 of 69 (84%) | 11 | 201 m | 25% | too steep (66), kerb too high (4), surface (1) |
| Powerchair, heavy duty | 58 of 114 (51%) | 42% | 50 of 58 (86%) | 8 | 166 m | 25% | too steep (55), kerb too high (4), surface (1) |
| Mobility scooter, pavement | 63 of 114 (55%) | 50% | 55 of 63 (87%) | 8 | 203 m | 25% | too steep (60), kerb too high (4), surface (1) |
| Rollator | 63 of 114 (55%) | 50% | 60 of 63 (95%) | 3 | 195 m | 10% | too steep (60), kerb too high (4), surface (1) |
| Pram or buggy | 44 of 114 (39%) | 26% | 40 of 44 (91%) | 4 | 161 m | 25% | too steep (40), kerb too high (4) |

Named streets that stop people most often here, to check on the ground first: Upper Bank Street (too steep); Bank Street (too steep); Mackenzie Walk (too steep); Marsh Wall (too steep); Adams Plaza (too steep).

