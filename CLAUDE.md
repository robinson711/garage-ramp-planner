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
- Design to 1:12. 1:10 is allowed only with a NOT ADA warning. Never steeper.
- Clear width is 36 in. Landings are 60 in long, with 60x60 at turns.
- Live load is 100 psf. Rails take a 200 lb point load. The planner uses 600 lb for users plus equipment.
- Wood ramp framing: 2x6 joists at 12 in on center; support lines at 48 in or less; doubled 2x6 beams (one ply on each post face, lapped and bolted), middle posts under inside landing beams; 4x4 ground-contact posts at 48 in or less with blocking and a hold-down each; ground-contact lumber wherever wood meets concrete or comes within 6 in of it (a warning, because Ground Contact 2x6 was not priced).
- An independent review (2026-11-27) drove these framing fixes, the lift warnings (0.4 in mirror margin, footprint from another model, 90-degree exit door opening) and the unknown-price lines. Fasteners must be hot-dip galvanized or stainless.
- The ramp is freestanding, with no drilling into the slab.
- Decking is offered as treated 5/4x6 or Trex Enhance Basics (3/16 in gap, add grip strips).
- **Finding:** no 1:12 or 1:10 ramp fits with the Palisade parked inside. The U-shaped 1:12 ramp fits only in an empty garage.
  - The **90-degree platform lift** fits with the car backed in, but the margins are tight.
  - The straight-through lift fails: the driver-side doors have no walking path.
  - So the site recommends the 90-degree lift. Check `tests/flow.test.js`.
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
- `js/draw.js`: SVG drawings. `js/view3d.js`: the 3D view. `js/scan.js`: in-browser scan reader.
- `js/app.js`: the 8-screen interface. State is kept in localStorage under `grp-state-v1`.
