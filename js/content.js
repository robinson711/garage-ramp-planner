// Words for the Info screen: assumptions, unverified items, sources, pro check, glossary, used items.
// Every rule here names where it came from. Anything we could not read from the official text is marked unverified.

export const SOURCES = [
  { group: 'Codes in force', items: [
    { t: 'Rutherford County current code adoptions (2018 International Codes, adopted Jan 17, 2019)', u: 'https://rutherfordcountytn.gov/currentadoptions' },
    { t: 'Rutherford County building FAQ (permits follow IRC R105.1; double fee without a permit)', u: 'https://rutherfordcountytn.gov/building-faq' },
    { t: 'Rutherford County Building Codes office (615-898-7734, 1 South Public Square, Room 101)', u: 'https://rutherfordcountytn.gov/building-codes' },
  ] },
  { group: 'Accessibility rules used as safe targets (2010 ADA Standards, U.S. Access Board)', items: [
    { t: 'Chapter 4: ramps (405), doors (404)', u: 'https://www.access-board.gov/ada/chapter/ch04/' },
    { t: 'Chapter 5: handrails (505)', u: 'https://www.access-board.gov/ada/chapter/ch05/' },
    { t: 'Chapter 3: floor surfaces, level changes, turning and clear floor space (302–305)', u: 'https://www.access-board.gov/ada/chapter/ch03/' },
  ] },
  { group: 'Home building code (2018 IRC) — read from county summaries, not the official text', items: [
    { t: 'Conejos County, CO: 2018 IRC ramp guide (1:12, landings, R311.8.2 36 in landing, handrails 34–38 in)', u: 'https://conejoscounty.colorado.gov/sites/conejoscounty/files/documents/2018%20Building%20Guide%20SFR-Ramps.pdf' },
    { t: 'Boulder County B32: stairways, handrails, ramps and guards (IRC summary)', u: 'https://bouldercounty.gov/property-and-land/land-use/building/building-publications/residential-stairways-handrails-ramps-and-guards-b32/' },
    { t: 'JLC: guards and handrails in the IRC (200 lb load at any point on the top rail)', u: 'https://www.jlconline.com/deck-builder/guards-handrails-and-the-2021-irc_o' },
  ] },
  { group: 'The car', items: [
    { t: 'Kelley Blue Book: 2024 Palisade specs (length 196.7 in)', u: 'https://www.kbb.com/hyundai/palisade/2024/specs' },
    { t: 'iSeeCars: 2024 Palisade dimensions (width 77.8 in without mirrors)', u: 'https://www.iseecars.com/car/2024-hyundai-palisade-dimensions' },
  ] },
  { group: 'Decking', items: [
    { t: 'Trex Decking Installation Guide 2026 (spans, gaps, screws; pages 22 and 24)', u: 'https://online.flippingbook.com/view/63974767/' },
    { t: 'Trex Select decking page', u: 'https://www.trex.com/products/decking/select/' },
  ] },
  { group: 'Lifts and kits', items: [
    { t: 'AmeriGlide Hercules 750 Residential (price, 90-degree adjacent exit option)', u: 'https://www.ameriglide.com/item/AmeriGlide---Hercules-750-Residential.html' },
    { t: 'Hercules 750 installation guide (PDF)', u: 'https://media.ameriglide.com/blobs/c0/c06787ea804615f3dcb3538e7d5f12f9.pdf' },
    { t: 'Hercules 750 job site preparation (PDF)', u: 'https://media.ameriglide.com/blobs/e2/e2b985348751895001db09130396be7b.pdf' },
    { t: 'AmeriGlide Stratos install manual (power, anchoring, 79 in overhead, permits)', u: 'https://media.ameriglide.com/blobs/35/35db92cfd057c4287f7fa1bedf163033.pdf' },
    { t: 'Harmar RPL400 listing (footprint 50 x 70 in, 115 V 15 A circuit)', u: 'https://www.medicaldepartmentstore.com/products/harmar-rpl-400-residential-vertical-platform-lift' },
    { t: 'Bruno residential platform lifts (dealer quote, concrete pad)', u: 'https://bruno.com/platform-lifts/residential' },
    { t: 'EZ-ACCESS PATHWAY 3G modular kits', u: 'https://ezaccess.com/products/pathway-3g-modular-access-system-kit' },
  ] },
  { group: 'Help programs', items: [
    { t: 'Tennessee Technology Access Program (TTAP): device loans and reuse, 1-833-772-8347', u: 'https://www.tn.gov/humanservices/ds/ttap.html' },
    { t: 'TennCare CHOICES minor home modifications (eligibility rules apply)', u: 'https://hmin.homemods.org/directory-state-profile/tn/' },
  ] },
];

/** Rules used by the planner, with their source. verified=false means we could not read the official text. */
export const RULES = [
  { rule: 'Owner\'s decision: the ramp is for people who walk (with a cane or walker). It is not built for a wheelchair. If a wheelchair is ever needed, a platform lift will be added.', src: 'Owner\'s decision, 2026-11-27', verified: true },
  { rule: 'Target slope 1:12 (1 in of rise per 12 in of run). The planner shows a warning for anything steeper and never allows steeper than 1:8.', src: 'IRC R311.8.1 per county summaries (1:12, or 1:8 where 1:12 is not possible)', verified: false },
  { rule: 'Clear width between handrails at least 30 in (owner\'s minimum). Wider is easier with a walker.', src: 'Owner\'s decision', verified: true },
  { rule: 'Level landings at the top, the bottom and every turn, at least 36 x 36 in.', src: 'IRC R311.8.2, from a county summary', verified: false },
  { rule: 'At least 36 in of level landing in front of the house door, so you can stand on the level while you open it.', src: 'Planner choice; IRC R311.3 door landing (not read)', verified: false },
  { rule: 'Rise per run 30 in at most (good practice; this rise is 23-1/2 in).', src: 'ADA 405.6 (used as a safe target)', verified: true },
  { rule: 'Handrails both sides, 34–38 in high, continuous, round and easy to grip.', src: 'IRC handrail rule per county summaries; ADA 505 used for grip size', verified: false },
  { rule: 'Edge curb along each side so a cane tip or walker foot cannot slip off the edge.', src: 'Planner choice (ADA 405.9 used as a guide)', verified: true },
  { rule: 'Threshold lip 1/2 in at most (1/4 in straight up, the rest beveled), so nobody trips at the door.', src: 'ADA 404.2.5, 303 (used as a safe target)', verified: true },
  { rule: 'Surface firm, stable and slip resistant.', src: 'ADA 302.1 (used as a safe target)', verified: true },
  { rule: 'Handrails and guards take 200 lb at any point in any direction.', src: 'IRC, per JLC article', verified: false },
  { rule: 'Live load for the ramp: we design to 100 psf (stricter than a deck). The IRC table value was not read.', src: 'IRC Table R301.5 (not read)', verified: false },
  { rule: 'Door between garage and house: solid wood 1-3/8 in, solid or honeycomb-core steel 1-3/8 in, or 20-minute rated; model code says self-closing.', src: 'IRC R302.5.1 (not read)', verified: false },
  { rule: 'Electrical panel working space 36 in deep in front.', src: 'NEC 110.26 (not read)', verified: false },
  { rule: 'Tennessee state rules for home platform lifts (only if a lift is added later).', src: 'Not found; ask the county and the TN Dept. of Labor elevator unit', verified: false },
  { rule: 'Handrail post hold-downs, the fence top rail used as a handrail, and the hanger type at the ramp slope have not been checked by an engineer.', src: 'Planner design choice', verified: false },
  { rule: 'Untreated framing is only for a dry, protected area. Wood in contact with concrete, or close to it, must be pressure-treated; the planner keeps every part within 6 in of the floor treated.', src: 'IRC R317.1 (not read)', verified: false },
  { rule: 'Spindle railing (optional): openings small enough that a 4 in ball cannot pass. Guards are generally required only where the walking surface is more than 30 in above the floor, and this ramp tops out at the 23-1/2 in rise, so the spindles are an extra, not a requirement. A 2x4 rail is not a graspable handrail, so the round handrail stays on every option.', src: 'IRC R312.1.1, R312.1.3, R311.7.8.5 (not read)', verified: false },
  { rule: 'Trex on a ramp: Trex publishes no ramp or wet slip numbers. We add grip strips.', src: 'Trex Installation Guide (no ramp data)', verified: false },
];

export const GENERAL_ASSUMPTIONS = [
  'The garage floor is flat where the ramp ends. If it slopes toward the garage door, measure the extra drop on the Measure screen.',
  'The slab is not post-tensioned. This is NOT checked. Nothing is drilled until it is checked (see the Build steps).',
  'The house is in unincorporated Rutherford County, so the county building office is the authority (the owner says it is not in city limits).',
  'The rolling racks are moved out and not shown.',
  'The water heater is tankless and looks gas-fired from the photos; it keeps a 30 x 30 in clear work space.',
  'The car is parked straight (not angled). Angling it does not open up room for a ramp in this garage.',
  'Car door positions, door swing and mirror size are estimates. Measure the real Palisade with a tape.',
  'The people using the ramp walk, with a cane or walker. All four side doors of the car must be able to open with 36 in of room. A wheelchair is not planned for; a lift would be added then.',
  'Labor is not in any price. Electrician work is flagged but not priced.',
  'Lift prices are from the seller\'s website on the date shown. Freight, gate and power work are not known and not included.',
  'Lowe\'s prices are for the Murfreesboro store on the date shown. Prices change. You can type a new price on the Shop screen.',
];

export const PRO_CHECK = [
  'A building official or licensed contractor should look at the frame before anyone uses the ramp.',
  'Joist hangers beside return posts: each return post stands 2 in from the landing, beside the outer joist, to leave room for the LUS26 hanger\'s side and nails (hanger size taken as about 1-3/4 in deep: UNVERIFIED). Check the real hanger against the post before drilling, and have the pro confirm the post and hanger both get full fastening.',
  'Bolt edge and end distance: most landing post bolts are about 1-3/4 in from the end of the joist they pass through (2-3/4 in at the top landing house side); the return post bolts are about 3-3/4 in or more from the joist end. That may be too close to the end of the wood for 1/2 in bolts. Have the pro say the minimum distance and whether any post must move (UNVERIFIED: the limit was not looked up).',
  'Handrail post connection: have an engineer or the building official say exactly how each post and its hold-down (Simpson DTT2Z) fasten to the frame. Published deck guides (JLC; Fairfax and Alexandria, VA deck details) say guard-post hardware does not give the needed strength on 2x6 joists, and this ramp uses 2x6 joists. Those guides are for deck guards, not ramp handrails on posts that stand on the floor, so whether they apply here is UNVERIFIED.',
  'The ramp is freestanding: nothing fastens it to the floor or the house. Have the pro confirm it cannot slide, rock or tip when someone leans hard on a handrail, and whether it should be anchored (only after the slab check below).',
  'Ask the county whether a permit is needed (ramp: probably; lift: very likely, plus an electrical permit for new wiring).',
  'Ask the builder or the county whether the slab is post-tensioned before ANY drilling or cutting into the floor.',
  'A licensed electrician for any new circuit or outlet for the lift.',
  'Wood ramp: have a pro check the handrail posts and hold-downs (200 lb push on the rail), the doubled beams, the tapered toe at the bottom, and that the fence top rail is strong enough as a handrail.',
  'The lift maker or dealer should confirm in writing: the 23-1/2 in rise is in range, the 90-degree exit works on this door side, and homeowner install keeps the warranty.',
  'Gas water heater: keep its clear space and its air supply. Ask a plumber or the gas company if anything near it changes.',
  'Door to the house: model code (IRC R302.5.1) calls for this door to be self-closing. The owner has decided not to add a closer. Keep the door itself as it is (do not swap it for a hollow door or cut a pet door into it).',
];

export const GLOSSARY = [
  ['Rise', 'How high you go up: from the garage floor to the top of the door threshold.'],
  ['Run', 'How far you go along the floor while going up.'],
  ['Slope 1:12', '1 inch up for every 12 inches along. The gentle target. 1:10 or 1:9 is steeper and harder to walk.'],
  ['ADA', 'The federal accessibility rules for public buildings. Homes do not have to follow them. The planner uses a few of them (rail grip, door lip) as safe targets.'],
  ['IRC', 'International Residential Code: the building code for houses that the county adopted (2018 edition).'],
  ['Landing', 'A flat, level resting spot at the top, bottom or a turn of a ramp.'],
  ['Switchback / U-shape', 'A ramp that goes one way, turns on a landing, and comes back the other way.'],
  ['Handrail', 'The round rail you hold. Both sides, 34–38 in high.'],
  ['Curb', 'A board on edge along the ramp side so a cane tip or walker foot cannot slip off.'],
  ['Threshold', 'The strip at the bottom of the door opening.'],
  ['Lip', 'A small step up. Keep it 1/2 in or less.'],
  ['Joist', 'A board on edge that holds up the deck boards.'],
  ['Beam', 'A board that holds up the joists.'],
  ['Post', 'An upright 4x4 that holds up beams and the handrail.'],
  ['On center (OC)', 'Measured from the middle of one board to the middle of the next.'],
  ['Ground contact', 'Treated lumber rated to touch concrete or soil. Use it wherever wood touches the floor.'],
  ['Kerf', 'The width the saw blade eats: 1/8 in.'],
  ['Trex', 'A composite deck board (wood fibers and plastic). Not structural. Costs more, lasts longer, no splinters.'],
  ['Platform lift (VPL)', 'A small elevator platform that raises a wheelchair straight up. The plan if a wheelchair is ever needed.'],
  ['90-degree exit', 'You roll onto the lift from one side and off it from the side next to it.'],
  ['Post-tensioned slab', 'A concrete floor with steel cables under high tension inside. Drilling into one can kill or injure. Look for stamps.'],
  ['Permit', 'Permission from the county building office before you build.'],
  ['UNVERIFIED', 'Not checked against an official source or a tape measure yet. Check it before you buy or build.'],
  ['ESTIMATE', 'A price or size we could not read from a real source. It is a guess, shown so totals make sense.'],
];

export const USED = {
  listings: [
    { t: 'Aluminum wheelchair ramp with handrails', price: 1200, where: 'Murfreesboro (Craigslist)', seen: '2026-11-27', posted: 'not shown', u: 'https://www.craigslist.org/view/d/murfreesboro-aluminum-wheelchair-ramp/o1nGTHJDZSSmWSwVbx4bWj', note: 'Length not given. A 23-1/2 in rise needs about 23 ft 6 in of ramp plus landings, so this alone is very likely too short.' },
    { t: 'Portable aluminum wheelchair ramp', price: 400, where: 'Lyles (Craigslist)', seen: '2026-11-27', posted: 'not shown', u: 'https://www.craigslist.org/view/d/lyles-portable-aluminum-wheelchair-ramp/3Fhhm1pLfRQr5NY7hXkyD2', note: 'Portable ramps are for a few inches of rise. Not for this door.' },
    { t: 'KOLOTOOL 7 ft portable folding ramp', price: 150, where: 'Mt. Juliet (Craigslist)', seen: '2026-11-27', posted: 'not shown', u: 'https://www.craigslist.org/view/d/mount-juliet-kolotool-7ft-portable/ffM6Qu5RVEomHVb7f4Rq2H', note: '7 ft at 1:12 covers 7 in of rise. Not for this door.' },
  ],
  noLift: 'No used platform lift was found for sale near Murfreesboro on 2026-11-27.',
  searches: [
    { t: 'Craigslist Nashville: wheelchair ramp', u: 'https://nashville.craigslist.org/search/sss?query=wheelchair%20ramp' },
    { t: 'Craigslist Nashville: platform lift', u: 'https://nashville.craigslist.org/search/sss?query=platform%20lift' },
    { t: 'Craigslist Nashville: wheelchair lift', u: 'https://nashville.craigslist.org/search/sss?query=wheelchair%20lift' },
    { t: 'Facebook Marketplace: wheelchair lift', u: 'https://www.facebook.com/marketplace/nashville/search/?query=wheelchair%20lift' },
    { t: 'eBay: vertical platform lift', u: 'https://www.ebay.com/sch/i.html?_nkw=vertical+platform+lift' },
    { t: 'TTAP device reuse program (free or low cost)', u: 'https://www.tn.gov/humanservices/ds/ttap.html' },
  ],
  inspectRamp: [
    'Get the length of every section, the landing sizes and the weight limit. Add them up against 23 ft 6 in of slope plus landings.',
    'Look for cracks at welds, bent rails, missing bolts and pins.',
    'Surface grip is not worn smooth.',
    'Handrails on both sides, solid, no wobble.',
    'Legs adjust and all feet are there.',
    'Ask for the maker, model and manual.',
  ],
  inspectLift: [
    'Maker, model, serial number and the year it was made.',
    'Its rise range covers 23-1/2 in, and it has the exit side you need (90-degree).',
    'See it run up and down with a person on it. Emergency stop and manual lowering work.',
    'Battery age and charger. Gates, interlocks and the sensor under the platform work.',
    'All manuals and the remote/call controls are there.',
    'Ask the maker if the warranty or parts support transfers, and who can service it near Murfreesboro.',
  ],
};
