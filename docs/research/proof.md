# The proof: how often a general map's step-free route doesn't fit

WIN-01. Made by `pnpm proof` on 2026-12-14, from the committed snapshots, with no live data. 150 random trips of 300 m to 1500 m (straight line) in each area, plus the acceptance journeys. Same seed every run.

How it works. For each trip we take the route a general map's step-free option would give: walking, avoiding steps, knowing nothing else about the person. Then we check every stretch of it against each person's limits (the app's presets). A barrier is a mapped fact the person can't pass: a kerb mapped higher than they can mount, a slope measured from LiDAR steeper than their limit, a width or surface they can't use. Missing data is never counted as a barrier; it is counted apart as "not known".

Buses are left out for everyone, so this compares the ground under your feet or wheels. Trains stay in, so London's step and gap onto the train counts.

LiDAR slopes are least sure on short stretches: bridges, raised decks and building edges can read as a sudden drop. So each table also gives the share with slopes on stretches under 15 m left out.

What this does and doesn't show. It shows how often the obvious step-free way crosses ground our data says this person can't pass. It doesn't show what Google itself returns (we can't run Google's router), and it doesn't show the ground is as mapped: that needs testers (WIN-02). The presets' limits are estimates until RES-01 checks them.

How slopes are judged (D-113). A stretch is too steep when its steepest 10 m is over the person's limit. The 10 m is the standards' own scale: Approved Document M (Table 1.1) and BS 8300-1:2018 allow a 1 in 20 ramp for 10 m between landings, and 1 in 12 for only 2 m, and Inclusive Mobility (2021, section 4.3) calls 1 in 12 the absolute maximum. Two things keep LiDAR from overstating it:

- **Not sure is not a barrier (RES-13).** A reading only just over the limit is within what LiDAR can tell apart: we take 10 cm of height error between two nearby points, which is 1 point of gradient over 10 m and 2 points over 5 m. Inside that margin the stretch counts as not known, never as a barrier. The 10 cm is our estimate, inside the Environment Agency's stated 15 cm; testers check it.
- **A change of level is not a slope (DATA-36).** Where a deck, podium, quay or retaining wall meets lower ground, the model steps from one level to the other, and a footway over it reads as a short, very steep pitch. Where the steepest 10 m is steeper than 1 in 12, climbs at least 0.5 m (one ramp flight's limit), and holds nearly all the height gained over 50 m of the line, we mark the stretch not known: it may be a ramp, steps or nothing. Canary Wharf's Upper Bank Street is one.

Before these two rules (2026-12-13) the manual wheelchair figures were 77% in Edinburgh, 77% in Newcastle and 66% in London. The slope limits are still each preset's estimate until RES-01, and testers should check the named streets below first (WIN-02).

## edinburgh-central (138 trips)

| Who | The step-free way crosses a barrier for them | Leaving out slopes on stretches under 15 m | Of those, Causeway finds a way that fits | Of those, no way fits and Causeway says so | Causeway's way is longer by (median) | Share of the step-free way we can't judge for them (median) | Commonest barriers |
|---|---|---|---|---|---|---|---|
| Manual wheelchair | 86 of 138 (62%) | 58% | 50 of 86 (58%) | 36 | 405 m | 67% | too steep (73), surface (19), kerb too high (18) |
| Manual wheelchair, pushed | 72 of 138 (52%) | 45% | 40 of 72 (56%) | 32 | 271 m | 69% | too steep (59), surface (19), kerb too high (18) |
| Powerchair, heavy duty | 66 of 138 (48%) | 39% | 39 of 66 (59%) | 27 | 231 m | 69% | too steep (50), surface (20), kerb too high (18) |
| Mobility scooter, pavement | 69 of 138 (50%) | 41% | 38 of 69 (55%) | 31 | 238 m | 69% | too steep (55), surface (20), kerb too high (18) |
| Rollator | 68 of 138 (49%) | 41% | 41 of 68 (60%) | 27 | 186 m | 4% | too steep (55), surface (20), kerb too high (18) |
| Pram or buggy | 50 of 138 (36%) | 27% | 39 of 50 (78%) | 11 | 196 m | 69% | too steep (38), kerb too high (18), too narrow (1) |

Named streets that stop people most often here, to check on the ground first: Piper's Walk (too steep, surface); Volunteer's Walk (surface, too steep); Gloucester Street (too steep); The Dry Dam (too steep); Reid's Close (too steep, kerb too high).

## newcastle-gateshead (141 trips)

| Who | The step-free way crosses a barrier for them | Leaving out slopes on stretches under 15 m | Of those, Causeway finds a way that fits | Of those, no way fits and Causeway says so | Causeway's way is longer by (median) | Share of the step-free way we can't judge for them (median) | Commonest barriers |
|---|---|---|---|---|---|---|---|
| Manual wheelchair | 95 of 141 (67%) | 65% | 69 of 95 (73%) | 26 | 661 m | 64% | too steep (95) |
| Manual wheelchair, pushed | 77 of 141 (55%) | 50% | 60 of 77 (78%) | 17 | 342 m | 65% | too steep (77) |
| Powerchair, heavy duty | 63 of 141 (45%) | 40% | 50 of 63 (79%) | 13 | 277 m | 66% | too steep (63) |
| Mobility scooter, pavement | 70 of 141 (50%) | 45% | 55 of 70 (79%) | 15 | 291 m | 65% | too steep (68), too narrow (2) |
| Rollator | 68 of 141 (48%) | 43% | 55 of 68 (81%) | 13 | 94 m | 11% | too steep (68) |
| Pram or buggy | 45 of 141 (32%) | 23% | 35 of 45 (78%) | 10 | 200 m | 66% | too steep (45) |

Named streets that stop people most often here, to check on the ground first: Side (too steep); Dog Bank (too steep); Pilgrim Street (too steep); Akenside Hill (too steep); Bridge Street (too steep).

## london-jubilee (114 trips)

| Who | The step-free way crosses a barrier for them | Leaving out slopes on stretches under 15 m | Of those, Causeway finds a way that fits | Of those, no way fits and Causeway says so | Causeway's way is longer by (median) | Share of the step-free way we can't judge for them (median) | Commonest barriers |
|---|---|---|---|---|---|---|---|
| Manual wheelchair | 38 of 114 (33%) | 25% | 30 of 38 (79%) | 8 | 188 m | 30% | too steep (34), kerb too high (4), surface (1) |
| Manual wheelchair, pushed | 27 of 114 (24%) | 15% | 21 of 27 (78%) | 6 | 136 m | 30% | too steep (23), kerb too high (4), surface (1) |
| Powerchair, heavy duty | 15 of 114 (13%) | 6% | 10 of 15 (67%) | 5 | 59 m | 31% | too steep (11), kerb too high (4), surface (1) |
| Mobility scooter, pavement | 19 of 114 (17%) | 6% | 14 of 19 (74%) | 5 | 118 m | 31% | too steep (15), kerb too high (4), surface (1) |
| Rollator | 19 of 114 (17%) | 6% | 16 of 19 (84%) | 3 | 59 m | 17% | too steep (15), kerb too high (4), surface (1) |
| Pram or buggy | 11 of 114 (10%) | 5% | 9 of 11 (82%) | 2 | 95 m | 30% | too steep (7), kerb too high (4) |

Named streets that stop people most often here, to check on the ground first: Adams Plaza (too steep); Mackenzie Walk (too steep); Broad Sanctuary (kerb too high); Parliament Square (kerb too high); Westminster Bridge Road (too steep).

