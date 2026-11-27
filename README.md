# Garage Ramp Planner

A free, step-by-step website for planning a safe, step-free way from a garage into a house. It is built for people who have never used a design tool.

The ramp is planned for people who walk, with a cane or a walker: 30 in between the handrails and 36 in landings. It is not built for a wheelchair. If a wheelchair is ever needed, the plan is to add a platform lift, which the site also prices.

**Live site:** https://robinson711.github.io/garage-ramp-planner/

## What it does

The site walks you through 8 screens:

1. **Start**: what the site is for.
2. **Measure**: a picture for every tape measurement. The cut list and the shopping list stay locked until every critical measurement is confirmed.
3. **Garage**: a to-scale 2D plan and a 3D view. You can drag the car, turn it around, choose which car doors open, and see plain-language red/green checks.
4. **Compare**: compares a wood ramp (with wood or Trex deck boards), an aluminum kit and, for later, a platform lift. Each is checked against the parked car. The gentlest ramp that fits is recommended, alongside used listings and inspection checklists.
5. **Shop**: Lowe's prices with item numbers, links and the date each was checked. Prices can be edited, and the list includes 10% contingency and tax. Labor is never included.
6. **Cut**: every board laid out on stock lengths with a 1/8 in saw kerf, with a labeled diagram.
7. **Build**: one step per page with large drawings, parts, tools, safety icons and a check before you move on.
8. **Info**: assumptions, items still UNVERIFIED, the rules used and their sources, a "have a pro check this" list, a glossary, and settings-file save and load.

The site is static, with no server, no tracking and no accounts. Progress is saved in your browser only. A LiDAR scan file can be opened for comparison; it stays on your device and is never uploaded.

## One source of truth

- Every size is in `data/project.json`.
- Every price is in `data/prices.json`.
- The drawings, checks, cut list, shopping list and build steps are all generated from those two files.

## Run it locally

```
python3 -m http.server 8000   # then open http://localhost:8000
npm test                      # Node 20+, no installs needed
```

## Important

This is a planning aid, not engineering or a permit. Check the county permit rules, confirm every measurement with a tape, and have a qualified person inspect the work before anyone uses it. Never drill into the slab until it is confirmed not to be post-tensioned.

three.js (MIT license) is included in `vendor/`.
