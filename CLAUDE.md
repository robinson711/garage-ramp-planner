# CLAUDE.md: Garage Ramp Planner

A static site, published with GitHub Pages from `main`, root folder. There is no build step. ES modules live in `js/`, data in `data/`, and three.js r170 is vendored in `vendor/`. Run tests with `npm test`.

## Standing rules (from the owner)
1. Safety first, then fit, then cost. Never hide a conflict to make a design work.
2. Spend no money: no paid services, API keys, trials or purchases.
3. Never invent a price, product, dimension or code rule. Label estimates (ESTIMATE / UNVERIFIED).
4. The repo and site are PUBLIC. Never commit photos, the LiDAR scan (any format), PDFs from the scan, names, a street address, GPS coordinates or other identifying details. `.gitignore` blocks these file types.
5. Write for someone who has never used a design tool: plain words, large text.
6. The owner installs. Assume basic building skills.
7. Do not contact sellers, businesses or officials. Give the owner the details instead.
8. Do not include labor in any price. Flag electrician and permit work, but do not price it.

## Site facts
- Rutherford County, TN, unincorporated (not inside city limits). 2018 I-codes adopted Jan 17, 2019. House built 1991.
- Two-car garage, L-shaped because the house occupies the back-left corner. One garage door. Epoxy floor.
- Rise is 23.5 in (taped). House door: 32 in clear, swings into the house, hinges on the side nearer the garage door, no closer.
- The only car is a 2024 Palisade (196.7 x 77.8 in without mirrors). Door positions and mirror size are ESTIMATES.
- The tankless water heater and filter need a 30 x 30 in clear space. Keep a 36 in path to the side door.

## Decisions
- **Walking users (owner, 2026-11-27):** the ramp is for people who walk (cane or walker), not a wheelchair. If a wheelchair is ever needed, a platform lift is added then. Minimum clear width 30 in. Landings 36 x 36 in (IRC R311.8.2, UNVERIFIED). 36 in of level landing at the door. No wheelchair door on the car (state `rules: 'walk-30'`; older saved states are migrated).
- Slope target 1:12. Steeper (1:11 to 1:8) shows a warning. Never steeper than 1:8 (IRC R311.8.1 per county summaries, UNVERIFIED).
- Live load is 100 psf. Rails take a 200 lb point load. The planner uses 600 lb for users plus equipment.
- Wood ramp framing: 2x6 joists at 12 in on center; support lines at 48 in or less; doubled 2x6 beams (one ply on each post face, lapped and bolted), middle posts under inside landing beams; 4x4 ground-contact posts at 48 in or less with blocking and a hold-down each; ground-contact lumber wherever wood meets concrete or comes within 6 in of it (a warning, because Ground Contact 2x6 was not priced).
- An independent review (2026-11-27) drove these framing fixes, the lift warnings (0.4 in mirror margin, footprint from another model, 90-degree exit door opening) and the unknown-price lines. Fasteners must be hot-dip galvanized or stainless.
- The ramp is freestanding, with no drilling into the slab.
- Decking is offered as treated 5/4x6, Trex Enhance Basics (3/16 in gap, add grip strips), or untreated 2x6 laid flat (indoor, 1/8 in gap, 3 in deck screws; price unknown until typed on the Shop screen).
- Landing joist boxes fill the layout along x (dx = wx) so run joists hang right on the rims; posts stand on the two y sides, outside the outer joists. Beam lines sit 3-1/4 in in from each box end (4-1/4 in at the house wall), so both plies are under the joists. Where a run starts inside a landing's post strip and a landing post stands in front of a run outer joist, that joist starts at the post and hangs on its face (-JP); return posts then start past the post strip. Landing joists are cut 3 in shorter than the box (dx - 3). A run that leaves or enters a landing through a y side starts at the landing's outer joist (it overlaps the 3-1/2 in post strip), and those landing posts double as the run's top posts.
- Audit fixes (2026-12-23): beam joints (ply + post + ply = 6-1/2 in) use 1/2 x 8 in bolts (`bolt8`); joists into beams and curbs into joists use 5/16 x 8 in screws (`grk8`); middle posts (-PM) stand between the beam plies up to the beam top, bolted; rail bends use elbow fittings (`railElbow`); these three are unknown-price lines. Grip tape is counted in inches once (the 180 in roll size is in prices.json). No post along the thin toe (frame under 5-1/2 in deep); the post at the sleeper line moves 11 in off the joist/toe joint and splice. The post-mounted rail ends AT its last post; the wall rail runs 12 in past the bottom and both its ends turn back to the wall with elbows (owner decision pending on the short car-side rail). Toe pieces stand on the floor; the sleeper is under the joist ends; splice blocks are ripped to 5-1/2 in. Hangers take 10d hanger nails (4 + 4), not screws. Spindle spaces come from the real post positions. `tests/core.test.js` checks that posts, plies and run outer joists never overlap in plan view. Packet and build screens say NOT READY while `REVIEW_OPEN` is set in app.js.
- Railing (owner, 2026-11-27): `railing: 'round'` (round metal handrail only) or `'spindle'` (2x4 top and bottom rails between posts, flush with the post outside face, 2x2x36 treated spindles on the deck side, bottom rail 2 in and top rail 32 in above the deck, gaps under 4 in). The round handrail stays on every option because a 2x4 is not graspable (IRC R311.7.8.5, UNVERIFIED). Guards are not required under 30 in (IRC R312.1.1, UNVERIFIED). Lowe's 2x4x8 (196087) and baluster (488978) show no online price, so they are unknown-price lines.
- Wall grab rails (owner, 2026-12-23): `windowRail: 'wall'` (default) or `'posts'`; `backWall: 'flush'` (default, L shape only) or `'gap'`. Flush: L0 runs from 1/2 in off the back wall (FLUSH_GAP, room for bolt heads) to its old car-side edge (y 56.5, so the 32 in door stays fully clear), and R1 and L1 slide back to the wall; the 7 in gained becomes floor at the bottom (slope stays 1:11). Parts on a wall side lose their handrail posts: posts that also carry a beam, blocks or the sleeper stay, cut flush with the joist tops (labels -PW, -P#W); rail-only posts go; no hold-down or blocking there. A landing corner post is short when it touches no post-rail side and touches a wall or the house wall. The rail screws to studs, brackets 48 in apart or less. Window position, stud layout and anything on those walls are not measured (UNVERIFIED). The flush L0 beams span more than 48 in, so each gets a middle post (-PM).
- Return posts (2026-12-23): where a landing is wider than the run beside it, the open landing edge gets a full-height return post on the run (-PR#), a short curb (-CR#) and a short handrail piece (spindle option adds -TRR#/-BRR#/-SBR#). The flush L0 leaves a 13 in edge beside R1 (it was 6 in), which is why these were added.
- Printing: `#print` is the whole build packet (cover, material list, tools, cut list, numbered steps, pro check); `#print/materials`, `#print/cuts` and `#print/steps` print one part. Letter size. The packet has a cover with contents, then numbered sections (at a glance, part names and how to read the drawings, shopping list, tools, cut list, build steps, pro check). Each build step starts a new page: goal, garage map, you-need box, Picture 1 (3D with lettered callouts and key), Picture 2 (from above), Picture 3 (from the side), then numbered words. While the plan is not confirmed, a PREVIEW watermark shows.
- **Finding (walking rules):** no 1:12 ramp fits with the Palisade parked inside. The 1:11 **L-shaped ramp** fits: out of the door toward the window wall (77 in run), turn, then down the window wall. The car pulls in at x 111.75, y 58.4, within about 2 in each way; the driver walks behind the car. The site recommends this ramp. The 1:12 U ramp fits only an empty garage. The 90-degree lift is listed for later. Check `tests/flow.test.js`.
- **Right-turn ramps (checked 2026-11-27):** turning right out of the door puts the first run at x 103.6–147, right where the car must park, so neither right-turn shape fits with the car inside at any slope (the car plus both door spaces would need about 27 in more width). Straight right never fits, even in an empty garage. "Right turn, then turn by the water heater" fits an empty garage only at 1:9 or 1:8. Both are offered as shapes so the owner can see them.
- Water heater space: the owner says about 3 ft at the right end of the heater wall is clear, so `heaterRight` is 67.6 (owner ESTIMATE). This gives the car about 5 in of side play at the L-ramp spot (x 109.25).
- Untreated framing option (protected indoor area): 2x6 parts swap to untreated #2 Prime SYP kiln-dried, except in any segment that comes within 6 in of the floor; posts, sleepers and the toe stay ground-contact treated (IRC R317.1, UNVERIFIED). Lowe's shows no online price without a store, so these lines are "price unknown" until typed on the Shop screen.
- The slab is believed not post-tensioned, but this is UNVERIFIED. Every drilling step requires checking for stamps and confirming with the builder or county first.
- Door self-closer: model code (IRC R302.5.1) calls for one. The owner chose not to add one. This is noted once, on the Info "pro check" list.

## Code map
- `js/geometry.js`: shapes, collision checks, and feet-and-inches formatting/parsing.
- `js/model.js`: room, zones, car shapes and car checks.
- `js/ramp.js`: ramp and lift layouts and rule checks.
- `js/search.js`: path finding, `evaluate()` and the layout search.
- `js/materials.js`: framing parts, cut packing (1/8 in kerf) and prices.
- `js/plan.js`: `computePlan()`, which produces everything the site shows, plus `compareAll()`.
- `js/steps.js`: build guides. `js/content.js`: sources, rules, glossary and used listings.
- `js/draw.js`: SVG drawings. `js/hardwaredraw.js`: 3D pictures of each hardware item (shopping list, Shop screen, each step) and close-ups of how pieces join. `js/isodraw.js`: 3D (isometric) SVG pictures with lettered callouts, for one landing, one run and the whole ramp. `js/framedraw.js`: dimensioned framing drawings (from above and from the side) for each run and landing, built from `plan.geom`. `js/view3d.js`: the 3D view. `js/scan.js`: in-browser scan reader.
- `js/app.js`: the 8-screen interface. State is kept in localStorage under `grp-state-v1`.
