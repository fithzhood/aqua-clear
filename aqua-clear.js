/* ===========================================================================
   AQUA SIEGE  —  open-world top-down water-gun survival (Vampire-Survivors feel)
   Vanilla JS, Canvas 2D. Mobile-first: SWIPE to move, TAP/HOLD a spot to shoot.
   Desktop fallback: WASD to move, click/hold to shoot toward cursor.
   =========================================================================== */
(() => {
"use strict";

/* ===========================================================================
   1. DATA
   =========================================================================== */
const COLORS = {
  blue:   { name: "Blue",   hex: "#3aa6ff" },
  red:    { name: "Red",    hex: "#ff5a52" },
  yellow: { name: "Yellow", hex: "#ffd24a" },
  green:  { name: "Green",  hex: "#46e07a" },
  white:  { name: "White",  hex: "#f2f7ff" },
};
const COLOR_UNLOCK_ORDER = ["yellow", "green", "white"];

// ---- Recipes (rebuilt) ----
// Every recipe is EXACTLY one unique pair of base colors: a mix matches when the
// tank holds both colors of the pair and nothing else (any amounts).
// 5 base colors -> C(5,2) = 10 unique pairs = 10 recipes, no overlaps possible.
const RECIPES = [
  { key: "purple", pair: ["blue", "red"], name: "Purple Water",
    output: { key: "purple", name: "Purple Water", color: "#a04dff", particle: "stream",
      damageMult: 1.15, fx: { slow: 0.6, slowDur: 1.4, knockback: 120 }, desc: "Slowing spray that shoves enemies back." } },
  { key: "storm", pair: ["blue", "yellow"], name: "Storm Water",
    output: { key: "storm", name: "Storm Water", color: "#caf0ff", particle: "spark",
      damageMult: 1.05, fx: { chain: 3, chainRange: 150, chainDmg: 0.5 }, desc: "Chain lightning arcs between nearby enemies." } },
  { key: "deepblue", pair: ["blue", "green"], name: "Deep Blue Water",
    output: { key: "deepblue", name: "Deep Blue Water", color: "#1e7bff", particle: "beam",
      damageMult: 1.25, fx: { pierce: true }, desc: "Abyssal high-pressure jet — shots pierce through every enemy." } },
  { key: "frost", pair: ["blue", "white"], name: "Frost Water",
    output: { key: "frost", name: "Frost Water", color: "#7fe9ff", particle: "snow",
      damageMult: 1.0, fx: { slow: 0.25, slowDur: 2, freezeChance: 0.25, freezeDur: 1.1, armorWhileActive: 0.2 }, desc: "Deep slow, a chance to freeze — and an icy shield (-20% damage taken)." } },
  { key: "sunfire", pair: ["red", "yellow"], name: "Sunfire Water",
    output: { key: "sunfire", name: "Sunfire Water", color: "#ff7a1a", particle: "ember",
      damageMult: 1.1, fx: { splash: 70, splashFactor: 0.6 }, desc: "Explosive splash damage around each hit." } },
  { key: "rose", pair: ["red", "green"], name: "Prismatic Rose",
    output: { key: "rose", name: "Prismatic Rose", color: "#ff8df0", particle: "rainbow",
      damageMult: 1.4, fx: { rainbow: true }, desc: "Red petals, green stem. Chaotic: a random effect on every hit, high damage." } },
  { key: "crimson", pair: ["red", "white"], name: "Crimson Water",
    output: { key: "crimson", name: "Crimson Water", color: "#ff2d2d", particle: "ember",
      damageMult: 1.15, fx: { burnDps: 26, burnDur: 3 }, desc: "White-hot: sets enemies ablaze with burn damage over time." } },
  { key: "amber", pair: ["yellow", "green"], name: "Amber Honey",
    output: { key: "amber", name: "Amber Honey", color: "#ffb23a", particle: "blob",
      damageMult: 1.0, fx: { knockback: 80, slow: 0.45, slowDur: 1.6, healOnHit: 1.2 }, desc: "Sticky sap: slows, shoves — and heals you a little on every hit." } },
  { key: "starlight", pair: ["yellow", "white"], name: "Starlight Water",
    output: { key: "starlight", name: "Starlight Water", color: "#9ed0ff", particle: "star",
      damageMult: 1.1, fx: { homing: true, xpMult: 1.4 }, desc: "Lucky homing stars — +40% XP from kills while equipped." } },
  { key: "toxic", pair: ["green", "white"], name: "Toxic Water",
    output: { key: "toxic", name: "Toxic Water", color: "#7bff3a", particle: "bubble",
      damageMult: 0.95, fx: { poisonDps: 18, poisonDur: 4, slow: 0.7, slowDur: 1.2 }, desc: "Never mix those chemicals: poison DoT plus a lingering slow." } },
];
// hint shown in the cookbook, derived from the pair
RECIPES.forEach(r => { r.hint = r.pair.map(k => COLORS[k].name).join(" + "); });

const WATER_TYPES = {
  blue:   { key: "blue",   name: "Blue Water",   color: COLORS.blue.hex,   particle: "stream", damageMult: 1.0, fx: {} },
  red:    { key: "red",    name: "Red Water",    color: COLORS.red.hex,    particle: "stream", damageMult: 1.1, fx: {} },
  yellow: { key: "yellow", name: "Yellow Water", color: COLORS.yellow.hex, particle: "stream", damageMult: 0.9, fx: {} },
  green:  { key: "green",  name: "Green Water",  color: COLORS.green.hex,  particle: "stream", damageMult: 1.0, fx: {} },
  white:  { key: "white",  name: "White Water",  color: COLORS.white.hex,  particle: "stream", damageMult: 0.95, fx: {} },
  black:  { key: "black",  name: "Black Water",  color: "#2a2a33",         particle: "dark",   damageMult: 0.5, fx: {},
            desc: "A failed mix. Weak — but a few bosses crumble against it." },
};
RECIPES.forEach(r => { WATER_TYPES[r.output.key] = r.output; });

// ---- Enemy types (slow, swarming creatures) ----
const ENEMY_TYPES = {
  bat:      { name: "Cave Bat", sprite: "bat", hp: 18, speed: 46, dmg: 7, radius: 13, xp: 4, color: "#8f6fe0",
    weak: ["blue", "frost", "storm"], resist: ["crimson"],
    notes: "Fragile but flutters in swarms. Cold water wrecks it." },
  slime:    { name: "Bog Slime", sprite: "slime", hp: 130, speed: 24, dmg: 16, radius: 26, xp: 15, color: "#5cc264", contactDot: true,
    weak: ["crimson", "sunfire"], resist: ["blue", "black"],
    notes: "Slow, fat, heavy hitter. Burn it — water just splashes off." },
  mushroom: { name: "Spore Cap", sprite: "mushroom", hp: 32, speed: 22, dmg: 9, radius: 16, xp: 11, color: "#ff5f8f", ranged: true,
    weak: ["storm", "starlight"], resist: ["purple"],
    notes: "Roots in place and spits spore clouds. Zap it from afar." },
  blobling: { name: "Blobling", sprite: "slimelet", hp: 54, speed: 34, dmg: 10, radius: 18, xp: 9, color: "#2fd0a0", splits: true,
    weak: ["purple", "sunfire"], resist: ["toxic"],
    notes: "Splits into two shardlings when popped. Splash is ideal." },
  knight:   { name: "Husk Knight", sprite: "knight", hp: 80, speed: 28, dmg: 12, radius: 18, xp: 13, color: "#a9b8d0", shield: true,
    weak: ["deepblue", "storm"], resist: ["frontal"],
    notes: "Shielded from the FRONT. Flank it, pierce its guard — or SHATTER the shield with Black Water." },
  spider:   { name: "Dusk Spider", sprite: "spider", hp: 24, speed: 78, dmg: 13, radius: 13, xp: 10, color: "#7a4fc0", speeder: true,
    weak: ["frost", "amber", "toxic"], resist: ["yellow"],
    notes: "The quick one — scuttles fast and bites hard. Slow it." },
  toad:     { name: "Bloat Toad", sprite: "toad", hp: 42, speed: 38, dmg: 6, radius: 17, xp: 12, color: "#9db83c", bomber: true,
    weak: ["frost", "blue"], resist: ["crimson", "sunfire"],
    notes: "Bursts in a wide blast on death. Freeze it before it pops." },
  shardling:{ name: "Shardling", sprite: "slimelet", hp: 16, speed: 50, dmg: 6, radius: 10, xp: 3, color: "#7deec6", hidden: true, notes: "" },
};

const BOSS_TYPES = [
  { name: "Tide Warden", sprite: "warden", hp: 1400, speed: 26, dmg: 24, radius: 54, xp: 220, color: "#3a86e8",
    weak: ["crimson"], resist: ["blue"], pattern: "spread", notes: "Ancient guardian. Boil it alive with Crimson Water." },
  { name: "Bismuth Golem", sprite: "golem", hp: 2200, speed: 22, dmg: 30, radius: 62, xp: 300, color: "#8f7ad6",
    weak: ["black"], resist: ["frost", "blue"], pattern: "charge", notes: "Crystalline titan. ONLY Black Water shatters its lattice." },
  { name: "Voidmaw", sprite: "void", hp: 1900, speed: 28, dmg: 26, radius: 56, xp: 280, color: "#5f35b0",
    weak: ["black"], resist: ["toxic", "purple"], pattern: "radial", notes: "A hungry rift. Feed it the void — Black Water undoes it." },
  { name: "Prism Moth", sprite: "moth", hp: 2600, speed: 30, dmg: 28, radius: 58, xp: 340, color: "#e04fc0",
    weak: ["rose"], resist: ["red", "yellow"], pattern: "orbs", notes: "Refracts all light. Only Prismatic Rose can wound her." },
  { name: "Magma Shell", sprite: "shell", hp: 3000, speed: 20, dmg: 32, radius: 60, xp: 400, color: "#ff6a2a",
    weak: ["frost"], resist: ["crimson", "sunfire"], pattern: "spiral", notes: "A molten fortress spitting spirals of fire. Quench it with Frost Water." },
  { name: "Rot Queen", sprite: "queen", hp: 3400, speed: 30, dmg: 30, radius: 58, xp: 440, color: "#93bf3a",
    weak: ["crimson"], resist: ["toxic", "amber"], pattern: "summon", notes: "Mother of the bog — endless brood. Burn her before it drowns you." },
  { name: "Gale Reaper", sprite: "reaper", hp: 3800, speed: 42, dmg: 34, radius: 52, xp: 480, color: "#a9cdee",
    weak: ["amber"], resist: ["storm", "blue"], pattern: "charge", notes: "Rides the wind in murderous dashes. Glue it down with Amber Honey." },
  { name: "Pale Sovereign", sprite: "sovereign", hp: 4400, speed: 26, dmg: 36, radius: 64, xp: 540, color: "#f1ebff",
    weak: ["rose"], resist: ["white", "starlight"], pattern: "radial", notes: "Colorless majesty. Only the Prismatic Rose offends its purity." },
];

// ---- Enhancements (>=15) ----
const ENHANCEMENTS = [
  { id: "dmg", cat: "off", name: "Pressure Boost", desc: "+20% water damage", apply: p => { p.damageMult *= 1.2; } },
  { id: "firerate", cat: "off", name: "Rapid Fire", desc: "+22% fire rate (uses more water)", apply: p => { p.fireRateMult *= 1.22; } },
  { id: "spread", cat: "off", name: "Spread Shot", desc: "+1 projectile per shot", apply: p => { p.spread += 1; }, max: 4 },
  { id: "splash", cat: "off", name: "Splash Tip", desc: "Shots splash on impact", apply: p => { p.splashBonus += 45; }, max: 3 },
  { id: "range", cat: "off", name: "Long Range", desc: "+30% projectile range & speed", apply: p => { p.rangeMult *= 1.3; } },
  { id: "maxhp", cat: "def", name: "Reinforced Hull", desc: "+1 max heart (and heal)", apply: p => { p.maxHp += 20; p.hp += 20; } },
  { id: "regen", cat: "def", name: "Self-Repair", desc: "+1.5 HP/sec regeneration", apply: p => { p.hpRegen += 1.5; } },
  { id: "armor", cat: "def", name: "Plating", desc: "+12% damage reduction", apply: p => { p.damageReduction = Math.min(0.7, p.damageReduction + 0.12); }, max: 5 },
  { id: "dodge", cat: "def", name: "Dash Boots", desc: "Unlock dash / shorten cooldown", apply: p => { if (!p.canDodge) p.canDodge = true; else p.dodgeCd = Math.max(1.2, p.dodgeCd - 0.6); } },
  { id: "magnet", cat: "util", name: "Gem Magnet", desc: "+50% XP gem pickup range", apply: p => { p.pickupRadius *= 1.5; } },
  { id: "pumpeff", cat: "util", name: "Pump Efficiency", desc: "Pump faster (fewer clicks per block)", apply: p => { p.pumpInterval = Math.max(0.1, p.pumpInterval - 0.06); }, max: 4 },
  { id: "extratank", cat: "util", name: "Extra Tank", desc: "Add a second/third water tank", apply: p => { if (p.tanks.length < 3) p.tanks.push(makeTank(p.tankCap)); }, avail: p => p.tanks.length < 3 },
  { id: "poolvol", cat: "util", name: "Deeper Ponds", desc: "+35% pond volume", apply: p => { p.poolVolMult *= 1.35; pools.forEach(pl => { pl.max = Math.ceil(pl.baseMax * p.poolVolMult); }); } },
  { id: "bigtank", cat: "util", name: "Bigger Tanks", desc: "+2 block capacity per tank", apply: p => { p.tankCap += 2; p.tanks.forEach(t => { t.cap = p.tankCap; }); }, max: 3 },
  { id: "unlockcolor", cat: "util", name: "New Pigment", desc: "Unlock a new water color", weight: 3, apply: p => { const n = nextUnlockableColor(p); if (n) p.colors.push(n); }, avail: p => nextUnlockableColor(p) !== null },
  { id: "raincd", cat: "util", name: "Rain Caller", desc: "-30% pond refill cooldown", apply: p => { p.rainCdMult *= 0.7; }, max: 3 },
  { id: "autoscan", cat: "util", name: "Field Scanner", desc: "Reveal a random monster entry", apply: () => { revealRandomMonster(); }, avail: () => Object.keys(ENEMY_TYPES).some(k => !ENEMY_TYPES[k].hidden && !monstro.has(k)) || BOSS_TYPES.some(b => !monstroBoss.has(b.name)) },
  { id: "lucky", cat: "util", name: "Lucky Drops", desc: "+12% loot chest drop chance", apply: p => { p.luckyDrops += 0.12; }, max: 4 },
  { id: "speed", cat: "util", name: "Swift Feet", desc: "+10% movement speed", apply: p => { p.speed *= 1.1; }, max: 4 },
];

/* ===========================================================================
   2. GLOBAL STATE / WORLD / CAMERA
   =========================================================================== */
const cv = document.getElementById("game-canvas");
let ctx = cv.getContext("2d"); // reassigned temporarily while rendering monster previews
let W = window.innerWidth, H = window.innerHeight, DPR = 1;

const WORLD = { w: 3600, h: 3600 };
const cam = { x: 0, y: 0 };

const G = { state: "menu", time: 0, wave: 0, shake: 0, bestWave: 0 };

let player = null;
let enemies = [];
let eProj = [];   // enemy projectiles
let pProj = [];   // player water projectiles
let chests = [];
let gems = [];    // XP gems
let heartDrops = []; // heart pickups
let pools = [];
let decos = [];   // static world decorations
let particles = [];
let fx = [];
let stats = null;

const monstro = new Set();
const monstroBoss = new Set();
const cookbook = new Set();

let spawnQueue = [];
let spawnTimer = 0;
let enhDeck = [];
let vignetteGrad = null; // cached edge-darkening gradient, invalidated on resize

/* ===========================================================================
   3. HELPERS
   =========================================================================== */
const rand = (a, b) => a + Math.random() * (b - a);
const randInt = (a, b) => Math.floor(rand(a, b + 1));
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const dist2 = (ax, ay, bx, by) => { const dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; };
const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const shuffle = arr => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };
const sx = wx => wx - cam.x; // world -> screen
const sy = wy => wy - cam.y;
const onScreen = (wx, wy, m = 80) => { const x = sx(wx), y = sy(wy); return x > -m && x < W + m && y > -m && y < H + m; };
function makeTank(cap) { return { blocks: [], cap }; }
// resolves any water key (base color OR recipe/composite) to a hex colour
function waterColorHex(key) { return (COLORS[key] && COLORS[key].hex) || (WATER_TYPES[key] && WATER_TYPES[key].color) || "#3aa6ff"; }

/* ---------------------------------------------------------------------------
   UI ICONS — inline SVG, same ink-and-gloss look as the sprites
   --------------------------------------------------------------------------- */
const DROP = (x, y, s, c) => `<path d="M${x} ${y - 5 * s}Q${x + 4.4 * s} ${y} ${x + 3.8 * s} ${y + 2.4 * s}Q${x} ${y + 6.4 * s} ${x - 3.8 * s} ${y + 2.4 * s}Q${x - 4.4 * s} ${y} ${x} ${y - 5 * s}Z" fill="${c}"/><path d="M${x - 1.7 * s} ${y + 0.6 * s}q-.2 ${1.5 * s} ${1 * s} ${2.3 * s}" stroke="#fff" stroke-width="${0.9 * s}" fill="none"/>`;
const TANK = (x, y, w, h, c, lv) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2.4" fill="#dff1ff"/><path d="M${x + 0.8} ${y + h * (1 - lv)}h${w - 1.6}v${h * lv - 2.6}q0 1.8-1.8 1.8h${-(w - 5.2)}q-1.8 0-1.8-1.8Z" fill="${c}" stroke="none"/><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2.4" fill="none"/>`;
const PLUS = (x, y, c, s = 1) => `<path d="M${x - 1.2 * s} ${y - 3.4 * s}h${2.4 * s}v${2.2 * s}h${2.2 * s}v${2.4 * s}h${-2.2 * s}v${2.2 * s}h${-2.4 * s}v${-2.2 * s}h${-2.2 * s}v${-2.4 * s}h${2.2 * s}Z" fill="${c}"/>`;
const HEART_SVG = "M12 20.4C5.8 16 2.4 12.8 2.4 8.6 2.4 5.4 4.7 3.4 7.2 3.4c2.2 0 3.9 1.3 4.8 3.1.9-1.8 2.6-3.1 4.8-3.1 2.5 0 4.8 2 4.8 5.2 0 4.2-3.4 7.4-9.6 11.8Z";
const ICONS = {
  dmg: DROP(9, 13, 1.35, "#3aa6ff") + `<path d="M18.4 3.2l3.2 4.4h-1.8v5.6h-2.8V7.6h-1.8Z" fill="#ffd23d"/>`,
  firerate: DROP(5.2, 15.4, 0.75, "#3aa6ff") + DROP(11.6, 12.4, 0.95, "#3aa6ff") + DROP(18.6, 8.8, 1.05, "#63c4ff"),
  spread: `<path d="M12 21L4.4 9.4M12 21V8M12 21l7.6-11.6" stroke="#ffd23d" stroke-width="2.2" fill="none"/>` + DROP(4.2, 7, 0.72, "#3aa6ff") + DROP(12, 5.2, 0.8, "#3aa6ff") + DROP(19.8, 7, 0.72, "#3aa6ff"),
  splash: `<path d="M12 2.4l2 5 4.2-3.2-.8 5.2 5 .8-4.2 3 3.4 4-5.2-.4.2 5.2L12 18.6 7.4 22l.2-5.2-5.2.4 3.4-4-4.2-3 5-.8-.8-5.2L10 7.4Z" fill="#3aa6ff"/><circle cx="12" cy="12.6" r="3.2" fill="#fff"/>`,
  range: `<path d="M2.4 14.6L14 9.6l-1.2-3 8.8 1.8-4.6 7.8-1.2-3L4 18Z" fill="#ffd23d"/><path d="M3 21h4M10 21h4M17 21h4" fill="none" stroke-width="2"/>`,
  maxhp: `<path d="${HEART_SVG}" fill="#ff4f6b"/>` + PLUS(12, 11, "#fff", 1.05),
  regen: PLUS(12, 11.6, "#5fd68a", 2.4),
  armor: `<path d="M12 2.2l8.4 2.8v6.4c0 5.2-3.6 8.6-8.4 10.6-4.8-2-8.4-5.4-8.4-10.6V5Z" fill="#8fb4d8"/><path d="M12 4.6v14.8c-3.6-1.8-6-4.4-6-8.2V6.6Z" fill="#d5e8f8" stroke="none"/>`,
  dodge: `<path d="M8.6 3.4h6.2v7.4l5 2.6c1.6.8 2 2.2 2 4.4H8.6Z" fill="#e8524a"/><path d="M8.6 17.8h13.2v2.6H8.6Z" fill="#fff"/><path d="M5.8 6H1.8M5.8 10.6H3M5.8 15.2H1.8" fill="none" stroke-width="2"/>`,
  magnet: `<path d="M4 3.4h5v8.4a3 3 0 0 0 6 0V3.4h5v8.4a8 8 0 0 1-16 0Z" fill="#ff4f6b"/><path d="M4 3.4h5v3.8H4ZM15 3.4h5v3.8h-5Z" fill="#eef4fb"/>`,
  pumpeff: `<rect x="6.6" y="9" width="8" height="12.4" rx="1.6" fill="#4a86d8"/><path d="M10.6 9V4.6M4 4.6h13.2" fill="none" stroke-width="2.4"/><path d="M14.6 12h4.4v3" fill="none" stroke-width="2.4"/>` + DROP(19, 18.6, 0.55, "#63c4ff"),
  extratank: TANK(2.6, 5, 8, 15.4, "#3aa6ff", 0.6) + TANK(13.4, 5, 8, 15.4, "#ff5a52", 0.8),
  poolvol: `<ellipse cx="12" cy="14.6" rx="10" ry="6.4" fill="#d8bd84"/><ellipse cx="12" cy="14.2" rx="7.8" ry="4.6" fill="#3aa6ff"/><path d="M7.4 14q2.2-1.8 4.4 0t4.6 0" fill="none" stroke="#fff"/><path d="M12 1.8l3 3.6h-1.8v3h-2.4v-3H9Z" fill="#ffd23d"/>`,
  bigtank: TANK(4, 3.4, 12, 17.6, "#3aa6ff", 0.7) + PLUS(18.6, 6, "#ffd23d", 0.95),
  unlockcolor: `<path d="M12 3C6.4 3 2.4 6.8 2.4 11.8S6.4 21 11.4 21c1.8 0 2.4-1.2 1.8-2.6-.6-1.6.4-2.8 2-2.8h2.6c2.4 0 3.8-1.6 3.8-4C21.600 6.600 17.400 3 12 3Z" fill="#f2d3a0"/><circle cx="7" cy="11.400" r="1.700" fill="#3aa6ff"/><circle cx="10" cy="7.200" r="1.700" fill="#ff5a52"/><circle cx="14.800" cy="7" r="1.700" fill="#ffd23d"/><circle cx="18" cy="10.600" r="1.700" fill="#46d07a"/>`,
  raincd: `<path d="M6.400 13.400a4.200 4.200 0 0 1 .4-8.300 5.600 5.600 0 0 1 10.600 1.100 3.700 3.700 0 0 1 .4 7.200Z" fill="#e6eefc"/><path d="M8 16.600l-1 3.400M12.600 16.600l-1 3.400M17.200 16.600l-1 3.400" fill="none" stroke="#3aa6ff" stroke-width="2.200"/>`,
  autoscan: `<path d="M14.600 14.600l6.400 6.400" stroke-width="4" fill="none"/><circle cx="10" cy="10" r="7" fill="#bfe8ff"/><path d="M6.200 9a4 4 0 0 1 3-2.800" stroke="#fff" stroke-width="1.800" fill="none"/>`,
  lucky: `<path d="M12.400 12.600q.6 5.200 3.400 8.600" fill="none" stroke-width="2.200"/><path d="M12 11.600C8.600 11.800 5 11 5 8.200 5 6 7.600 5.600 8.600 7 8.200 4.400 9.400 2.800 11 3.200 13 3.800 12.800 8 12 11.600ZM12 11.600C12.400 8.200 13.600 4.800 16.200 5.200c2.200.4 2.200 2.800.8 3.600 2.400-.2 3.800 1.200 3.200 2.800-.8 2-5 1.400-8.200 0ZM12 11.600c-.4 3.400-1.800 6.400-4.200 6-2-.4-2-2.600-.8-3.400-2.200.2-3.600-1-3-2.600.8-1.800 5-1.400 8 0Z" fill="#46c46a"/>`,
  speed: `<path d="M13.400 1.800L4.200 13.400h6L8.600 22.200 19.800 9.400h-6.400Z" fill="#ffd23d"/>`,
  book: `<path d="M12 5.600C9.600 3.800 6 3.400 2.200 4v14.200c3.800-.6 7.400-.2 9.800 1.600 2.400-1.800 6-2.200 9.800-1.600V4C18 3.400 14.400 3.800 12 5.600Z" fill="#fff6dc"/><path d="M12 5.600v14.200" fill="none"/><path d="M4.800 7.600q2.400-.2 4.600.6M4.800 11q2.400-.2 4.600.6" fill="none" stroke="#7fa6cc"/>` + DROP(16.800, 11.400, 0.7, "#3aa6ff"),
  lock: `<path d="M7.200 11V8a4.800 4.800 0 0 1 9.600 0v3" fill="none" stroke-width="2.400"/><rect x="4.600" y="10.400" width="14.800" height="11" rx="2.600" fill="#9fb2c8"/><circle cx="12" cy="15.200" r="1.600" fill="#14183a"/><path d="M12 15.600v2.600" fill="none" stroke-width="2"/>`,
  swap: `<path d="M3 8.400h12V4.800l6.400 5.400H3ZM21 15.600H9v3.600l-6.400-5.400H21Z" fill="#ffd23d"/>`,
  close: `<path d="M5.600 5.600l12.800 12.800M18.400 5.600L5.600 18.400" fill="none" stroke-width="7"/><path d="M5.600 5.600l12.800 12.800M18.400 5.600L5.600 18.400" fill="none" stroke="#fff" stroke-width="3.600"/>`,
  crown: `<path d="M3 18.600L1.800 7l5.400 4.200L12 3.600l4.800 7.600L22.200 7 21 18.600Z" fill="#ffc738"/><circle cx="12" cy="14.400" r="1.900" fill="#ff4f6b"/>`,
};
const wrapIcon = (body, cls = "") => `<svg class="ico ${cls}" viewBox="0 0 24 24" stroke="#14183a" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${body}</svg>`;
const icon = (id, cls) => wrapIcon(ICONS[id] || "", cls);
const dropIcon = key => wrapIcon(DROP(12, 11.4, 1.75, waterColorHex(key)), "drop");
const flaskIcon = col => wrapIcon(`<path d="M9 6.600h6v3.200a6.600 6.600 0 1 1-6 0Z" fill="#dff1ff"/><path d="M5.900 14.400q3-1.600 6.100 0t6.100 0a6.200 6.200 0 1 1-12.200 0Z" fill="${col}" stroke="none"/><path d="M9 6.600h6v3.200a6.600 6.600 0 1 1-6 0Z" fill="none"/><rect x="8.200" y="2.600" width="7.600" height="4" rx="1.300" fill="#c98a4b"/><path d="M7.800 13.200a4.600 4.600 0 0 1 1.800-2" stroke="#fff" stroke-width="1.700" fill="none"/>`, "flask");

/* ===========================================================================
   4. AUDIO
   =========================================================================== */
let actx = null;
function beep(freq, dur, type = "sine", vol = 0.1) {
  try {
    if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
    const o = actx.createOscillator(), g = actx.createGain();
    o.type = type; o.frequency.value = freq; g.gain.value = vol;
    o.connect(g); g.connect(actx.destination);
    const t = actx.currentTime;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.start(t); o.stop(t + dur);
  } catch (e) {}
}

/* ===========================================================================
   5. INPUT  —  swipe to move, tap/hold a spot to shoot
   =========================================================================== */
const keys = {};
const pointers = new Map(); // touch pointers: {ox,oy,x,y,t0,mode:'press'|'move'}
const mouse = { x: W / 2, y: H / 2, firing: false, present: false };
const pendingShots = []; // quick-tap world targets to fire once
let pumpHeld = false;
let lastAim = { x: 1, y: 0 };
const MOVE_THRESH = 14; // lower threshold: small swipes register as movement sooner

cv.addEventListener("pointerdown", e => {
  // accept touches during the boss warning too, so a swipe started there
  // is already tracked the instant play resumes
  if (G.state !== "playing" && G.state !== "bosswarn") return;
  if (e.pointerType === "mouse") { mouse.present = true; mouse.x = e.clientX; mouse.y = e.clientY; mouse.firing = true; return; }
  pointers.set(e.pointerId, { ox: e.clientX, oy: e.clientY, x: e.clientX, y: e.clientY, t0: performance.now(), mode: "press" });
}, { passive: true });

window.addEventListener("pointermove", e => {
  if (e.pointerType === "mouse") { mouse.x = e.clientX; mouse.y = e.clientY; mouse.present = true; return; }
  const p = pointers.get(e.pointerId);
  if (!p) return;
  p.x = e.clientX; p.y = e.clientY;
  if (p.mode === "press" && Math.hypot(p.x - p.ox, p.y - p.oy) > MOVE_THRESH) p.mode = "move";
}, { passive: true });

function endPointer(e) {
  if (e.pointerType === "mouse") { mouse.firing = false; return; }
  const p = pointers.get(e.pointerId);
  if (p) {
    const totalDist = Math.hypot(p.x - p.ox, p.y - p.oy);
    // treat as tap if short duration and small displacement (even if mode switched to "move")
    if (G.state === "playing" && performance.now() - p.t0 < 450 && totalDist < 30) pendingShots.push({ x: cam.x + p.x, y: cam.y + p.y });
    pointers.delete(e.pointerId);
  }
}
window.addEventListener("pointerup", endPointer, { passive: true });
window.addEventListener("pointercancel", endPointer, { passive: true });
// if the app/tab loses focus mid-touch we may never get the pointerup:
// clear every input latch so nothing sticks (ghost movement / endless firing)
window.addEventListener("blur", () => {
  pointers.clear(); mouse.firing = false; pumpHeld = false;
  for (const k in keys) keys[k] = false;
});

window.addEventListener("keydown", e => {
  const k = e.key.toLowerCase();
  keys[k] = true;
  if (k === " ") { e.preventDefault(); pumpHeld = true; }
  if (k === "tab") { e.preventDefault(); switchTank(); }
  if (k === "b") toggleBook();
  if (k === "m") tryMix(player && player.active);
  if (k === "shift" && player && player.canDodge) doDodge();
});
window.addEventListener("keyup", e => { const k = e.key.toLowerCase(); keys[k] = false; if (k === " ") pumpHeld = false; });
window.addEventListener("contextmenu", e => e.preventDefault());
window.addEventListener("gesturestart", e => e.preventDefault());
document.addEventListener("dblclick", e => e.preventDefault());

/* ===========================================================================
   6. CANVAS SIZING
   =========================================================================== */
function resize() {
  W = window.innerWidth; H = window.innerHeight;
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  cv.width = W * DPR; cv.height = H * DPR;
  cv.style.width = W + "px"; cv.style.height = H + "px";
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  vignetteGrad = null; // rebuilt at the new size on next frame
}
window.addEventListener("resize", resize);
resize();

/* ===========================================================================
   7. WORLD SETUP
   =========================================================================== */
function setupWorld() {
  // ponds spread across the map
  pools = [];
  const spots = [
    { x: 0.30, y: 0.28, color: "blue" }, { x: 0.72, y: 0.24, color: "red" },
    { x: 0.18, y: 0.62, color: "red" },  { x: 0.55, y: 0.55, color: "blue" },
    { x: 0.84, y: 0.70, color: "blue" }, { x: 0.40, y: 0.85, color: "red" },
  ];
  for (const s of spots) {
    pools.push({ x: s.x * WORLD.w, y: s.y * WORLD.h, r: 74, color: s.color,
      baseMax: 10, max: 10, vol: 10, empty: false, cooldown: 0, raining: 0, refillTo: null,
      // per-pool organic outline: radius multipliers sampled around the rim
      wob: Array.from({ length: 14 }, () => rand(0.86, 1.16)) });
  }
  buildTerrain();
  // scattered decorations (consistent for the session)
  decos = [];
  const free = (x, y, m) => x > 20 && y > 20 && x < WORLD.w - 20 && y < WORLD.h - 20 && !pools.some(p => dist(x, y, p.x, p.y) < p.r + m);
  const put = (x, y, kind, s) => decos.push({ x, y, kind, s, h: rand(0, 6.28), v: randInt(0, 5) % (kind === "pine" || kind === "blossom" ? 1 : kind === "flower" ? 4 : kind === "rock" || kind === "shroom" ? 2 : 3) });
  // groves of a single kind, off the paths and away from the starting spot
  for (let i = 0; i < 40; i++) {
    const gx = rand(100, WORLD.w - 100), gy = rand(100, WORLD.h - 100), kind = pick(["tree", "tree", "pine", "blossom"]);
    if (dist(gx, gy, WORLD.w / 2, WORLD.h / 2) < 260) continue;
    for (let k = randInt(3, 6); k > 0; k--) { const x = gx + rand(-115, 115), y = gy + rand(-85, 85); if (free(x, y, 70) && free(x, y - 62, 72) && !nearPath(x, y, 48)) put(x, y, kind, rand(0.85, 1.25)); }
    for (let k = randInt(2, 4); k > 0; k--) { const x = gx + rand(-140, 140), y = gy + rand(-110, 110); if (free(x, y, 45) && !nearPath(x, y, 30)) put(x, y, pick(["bush", "fern", "shroom", "fern", "log"]), rand(0.85, 1.2)); }
  }
  const kinds = ["flower", "flower", "flower", "rock", "bush", "tuft", "tuft", "fern", "shroom", "stone"];
  for (let i = 0; i < 520; i++) {
    const x = rand(40, WORLD.w - 40), y = rand(40, WORLD.h - 40), kind = pick(kinds);
    if (free(x, y, 38) && !nearPath(x, y, kind === "stone" ? 8 : 28)) put(x, y, kind, rand(0.8, 1.3));
  }
  // the forest closes the map
  for (let q = 0; q < WORLD.w; q += 46) for (const [x, y] of [[q, 14], [q, WORLD.h - 6], [12, q], [WORLD.w - 12, q]]) put(x + rand(-9, 9), y + rand(-10, 10), pick(["pine", "tree", "pine", "bush"]), rand(1, 1.35));
  // reeds and pebbles dress every pond bank
  for (const p of pools) for (let i = 0; i < 11; i++) {
    const a = i / 11 * 6.28 + rand(-0.2, 0.2), rr = p.r * p.wob[Math.floor((a + 6.28) / 6.28 * 14) % 14] + rand(16, 24);
    if (a > 1.1 && a < 2.05) continue; // keep the label readable
    put(p.x + Math.cos(a) * rr, p.y + Math.sin(a) * rr, pick(["reed", "reed", "stone", "tuft", "flower"]), rand(0.8, 1.15));
  }
}

function newPlayer() {
  return {
    x: WORLD.w / 2, y: WORLD.h / 2, radius: 15,
    hp: 100, maxHp: 100, speed: 158,
    damageMult: 1, fireRateMult: 1, spread: 1, splashBonus: 0, rangeMult: 1,
    fireCd: 0,
    damageReduction: 0, hpRegen: 0,
    canDodge: false, dodgeCd: 4, dodgeTimer: 0, dashTimer: 0, dashVX: 0, dashVY: 0,
    pumpInterval: 0.26, pumpCdTimer: 0,
    poolVolMult: 1, rainCdMult: 1, luckyDrops: 0, pickupRadius: 85,
    tankCap: 10, tanks: [makeTank(10)], active: 0,
    colors: ["blue", "red"],
    level: 1, xp: 0, xpNext: 16,
    hurtFlash: 0, contactCd: 0, walk: 0, face: 0,
  };
}

function startGame() {
  player = newPlayer();
  for (let i = 0; i < 6; i++) player.tanks[0].blocks.push({ type: "blue", amt: 1 });
  enemies = []; eProj = []; pProj = []; chests = []; gems = []; heartDrops = []; particles = []; fx = [];
  monstro.clear(); monstroBoss.clear(); cookbook.clear();
  bookOpen = false; lastHeartsKey = ""; pendingShots.length = 0; pointers.clear();
  setupWorld();
  enhDeck = [];
  // hidden debug helper: ?wave=N starts the run at wave N (testing only)
  const dbgWave = parseInt(new URLSearchParams(location.search).get("wave"), 10);
  G.wave = (dbgWave > 1) ? dbgWave - 1 : 0;
  G.time = 0; G.shake = 0;
  stats = { kills: 0, bosses: 0, wavesSurvived: 0, time: 0 };
  hide("main-menu"); hide("game-over"); hide("card-select"); hide("book-overlay");
  show("hud");
  buildTankUI();
  updateCamera();
  G.state = "playing";
  nextWave();
}

function updateCamera() {
  cam.x = clamp(player.x - W / 2, 0, Math.max(0, WORLD.w - W));
  cam.y = clamp(player.y - H / 2, 0, Math.max(0, WORLD.h - H));
}

/* ===========================================================================
   8. WAVES & SPAWNING (around the player, just off-screen)
   =========================================================================== */
function nextWave() {
  G.wave++;
  document.getElementById("wave-text").textContent = "WAVE " + G.wave;
  if (G.wave % 5 === 0) {
    // endless: bosses cycle forever; each full cycle returns them stronger (★2, ★3…)
    const bi = G.wave / 5 - 1;
    const boss = BOSS_TYPES[bi % BOSS_TYPES.length];
    const cycle = Math.floor(bi / BOSS_TYPES.length);
    const dispName = boss.name + (cycle > 0 ? " ★" + (cycle + 1) : "");
    G.state = "bosswarn";
    document.getElementById("boss-warn-name").textContent = dispName;
    document.getElementById("boss-warn-art").src = monsterArt("boss_" + boss.name, boss, 190, false);
    show("boss-warning");
    beep(120, 0.5, "sawtooth", 0.15);
    setTimeout(() => {
      hide("boss-warning"); G.state = "playing";
      spawnBoss(boss, bi, cycle, dispName);
      const n = 3 + Math.floor(G.wave / 5);
      for (let i = 0; i < n; i++) spawnQueue.push(pick(["bat", "mushroom", "spider"]));
    }, 2000);
  } else {
    const count = 6 + Math.round(G.wave * 2.2);
    const types = waveEnemyPool(G.wave);
    spawnQueue = [];
    for (let i = 0; i < count; i++) spawnQueue.push(pick(types));
    spawnTimer = 0;
  }
  banner("WAVE " + G.wave);
}

function waveEnemyPool(w) {
  const pool = ["bat", "bat", "bat"];
  if (w >= 2) pool.push("spider", "mushroom");
  if (w >= 3) pool.push("slime", "blobling");
  if (w >= 4) pool.push("knight", "toad");
  if (w >= 6) pool.push("slime", "knight");
  return pool;
}

function spawnPosAroundPlayer() {
  const ang = rand(0, Math.PI * 2);
  const radius = Math.max(W, H) * 0.62 + rand(0, 160);
  return {
    x: clamp(player.x + Math.cos(ang) * radius, 30, WORLD.w - 30),
    y: clamp(player.y + Math.sin(ang) * radius, 30, WORLD.h - 30),
  };
}

function spawnEnemy(typeKey) {
  const t = ENEMY_TYPES[typeKey];
  const hpMult = 1 + G.wave * 0.08, spMult = 1 + G.wave * 0.018, dmgMult = 1 + G.wave * 0.045;
  const pos = spawnPosAroundPlayer();
  enemies.push({
    type: typeKey, def: t, x: pos.x, y: pos.y, radius: t.radius,
    hp: t.hp * hpMult, maxHp: t.hp * hpMult, speed: t.speed * spMult, dmg: t.dmg * dmgMult, xp: t.xp,
    burnT: 0, burnDps: 0, poisonT: 0, poisonDps: 0, slowT: 0, slowFactor: 1, stunT: 0,
    facing: 0, shielded: !!t.shield, shootT: rand(0.6, 2.4), hurt: 0, anim: Math.random() * 6.28, isBoss: false,
  });
}

function spawnBoss(boss, bi, cycle, dispName) {
  // endless scaling: steady growth per boss fight, plus a hard bump per full cycle
  const hpMult = (1 + bi * 0.45) * (1 + cycle * 0.5);
  const dmgMult = 1 + bi * 0.05 + cycle * 0.3;
  const spMult = 1 + cycle * 0.12;
  const pos = spawnPosAroundPlayer();
  enemies.push({
    type: "boss", def: boss, name: dispName || boss.name, x: pos.x, y: pos.y, radius: boss.radius,
    hp: boss.hp * hpMult, maxHp: boss.hp * hpMult, speed: boss.speed * spMult, dmg: boss.dmg * dmgMult, xp: Math.round(boss.xp * (1 + cycle * 0.5)),
    burnT: 0, burnDps: 0, poisonT: 0, poisonDps: 0, slowT: 0, slowFactor: 1, stunT: 0,
    pattern: boss.pattern, atkT: 2.5, chargeT: 0, charging: false, anim: 0, spiralA: 0,
    weak: boss.weak, resist: boss.resist, isBoss: true, hurt: 0,
  });
}

/* ===========================================================================
   9. TANK / WATER / PUMP / MIX
   =========================================================================== */
// Next colour the "New Pigment" upgrade can grant:
//  1) base colours in order (yellow, green);
//  2) once ALL base colours are unlocked, composite colours — but only of
//     recipes the player has actually created (present in the cookbook).
function nextUnlockableColor(p) {
  const base = COLOR_UNLOCK_ORDER.find(c => !p.colors.includes(c));
  if (base) return base;
  if (!COLOR_UNLOCK_ORDER.every(c => p.colors.includes(c))) return null;
  const comp = RECIPES.find(r => cookbook.has(r.key) && !p.colors.includes(r.output.key));
  return comp ? comp.output.key : null;
}

function activeTank() { return player.tanks[player.active]; }
function tankCount(t) { return t.blocks.length; }
function activeWaterType() { const t = activeTank(); return t.blocks.length ? (WATER_TYPES[t.blocks[0].type] || WATER_TYPES.blue) : null; }

function switchTank() {
  if (!player || player.tanks.length < 2) return;
  player.active = (player.active + 1) % player.tanks.length;
  buildTankUI(); beep(440, 0.05, "square", 0.08);
}

function nearestPool() {
  let best = null, bd = Infinity;
  for (const p of pools) { const d = dist(player.x, player.y, p.x, p.y); if (d < p.r + player.radius + 46 && d < bd) { bd = d; best = p; } }
  return best;
}

function doPump() {
  const t = activeTank();
  if (tankCount(t) >= t.cap) return false;
  const p = nearestPool();
  if (!p || p.vol < 1 || p.empty) return false;
  p.vol -= 1;
  if (p.vol <= 0) { p.vol = 0; p.empty = true; p.cooldown = 20 * player.rainCdMult; }
  t.blocks.push({ type: p.color, amt: 1 });
  buildTankUI();
  beep(300 + tankCount(t) * 18, 0.06, "sine", 0.08);
  for (let i = 0; i < 5; i++) particles.push({ x: player.x, y: player.y, vx: rand(-40, 40), vy: rand(-90, -30), life: 0.4, max: 0.4, c: waterColorHex(p.color), r: 3, kind: "spark" });
  return true;
}

function tryMix(idx) {
  if (G.state !== "playing" || !player) return;
  const t = player.tanks[idx];
  if (!t || !t.blocks.length) return;
  const c = { blue: 0, red: 0, yellow: 0, green: 0, white: 0 };
  for (const b of t.blocks) if (c[b.type] !== undefined) c[b.type]++;
  // a recipe matches when the tank holds EXACTLY its two base colors (any amounts)
  const present = Object.keys(c).filter(k => c[k] > 0);
  let matched = null;
  if (present.length === 2) matched = RECIPES.find(r => r.pair.every(k => c[k] > 0)) || null;
  const outKey = matched ? matched.output.key : "black";
  for (const b of t.blocks) b.type = outKey;
  buildTankUI();
  if (matched) {
    if (!cookbook.has(matched.key)) { cookbook.add(matched.key); banner("DISCOVERED: " + matched.name); }
    beep(660, 0.12, "triangle", 0.12); beep(880, 0.12, "triangle", 0.1);
    flashText(player.x, player.y - 34, matched.output.name, matched.output.color);
  } else { beep(90, 0.25, "sawtooth", 0.13); flashText(player.x, player.y - 34, "BLACK WATER", "#888"); }
}

/* ===========================================================================
   10. DODGE
   =========================================================================== */
function doDodge() {
  if (!player.canDodge || player.dodgeTimer > 0) return;
  let dx = moveDirX(), dy = moveDirY();
  if (dx === 0 && dy === 0) { dx = lastAim.x; dy = lastAim.y; }
  const m = Math.hypot(dx, dy) || 1;
  player.dashVX = dx / m * 680; player.dashVY = dy / m * 680;
  player.dashTimer = 0.18; player.dodgeTimer = player.dodgeCd;
  beep(520, 0.1, "sine", 0.1);
}

/* ===========================================================================
   11. INPUT VECTORS
   =========================================================================== */
function moveDirX() {
  for (const p of pointers.values()) if (p.mode === "move") { const dx = p.x - p.ox, dy = p.y - p.oy, m = Math.hypot(dx, dy) || 1; return dx / m * clamp(m / 30, 0, 1); }
  let x = 0; if (keys["a"] || keys["arrowleft"]) x -= 1; if (keys["d"] || keys["arrowright"]) x += 1; return x;
}
function moveDirY() {
  for (const p of pointers.values()) if (p.mode === "move") { const dx = p.x - p.ox, dy = p.y - p.oy, m = Math.hypot(dx, dy) || 1; return dy / m * clamp(m / 30, 0, 1); }
  let y = 0; if (keys["w"] || keys["arrowup"]) y -= 1; if (keys["s"] || keys["arrowdown"]) y += 1; return y;
}
// returns a world-space fire target if currently firing, else null
function fireTarget() {
  for (const p of pointers.values()) if (p.mode === "press") return { x: cam.x + p.x, y: cam.y + p.y };
  if (mouse.present && mouse.firing) return { x: cam.x + mouse.x, y: cam.y + mouse.y };
  return null;
}

/* ===========================================================================
   12. UPDATE
   =========================================================================== */
function update(dt) {
  G.time += dt; stats.time += dt;
  if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 30);

  // pumping (movement locked while actively pumping)
  const pumpingNow = pumpHeld && nearestPool();
  player.pumpCdTimer -= dt;
  if (pumpingNow && player.pumpCdTimer <= 0) { doPump(); player.pumpCdTimer = player.pumpInterval; }

  // movement (swipe anywhere); the sprite turns to face the direction of travel
  let movedThisFrame = false;
  if (player.dashTimer > 0) { player.dashTimer -= dt; player.x += player.dashVX * dt; player.y += player.dashVY * dt;
    particles.push({ x: player.x + rand(-8, 8), y: player.y + 12, vx: rand(-20, 20), vy: rand(-30, 0), life: 0.4, max: 0.4, c: "#eef8ff", r: rand(3, 6), kind: "puff" }); }
  else if (!pumpingNow) {
    let mx = moveDirX(), my = moveDirY();
    const m = Math.hypot(mx, my);
    if (m > 1) { mx /= m; my /= m; }
    player.x += mx * player.speed * dt; player.y += my * player.speed * dt;
    if (m > 0.05) { player.walk += dt * 10; player.face = Math.atan2(my, mx); movedThisFrame = true;
      if (Math.random() < dt * 7) particles.push({ x: player.x - mx * 6, y: player.y + 15, vx: -mx * 14, vy: -8, life: 0.35, max: 0.35, c: "#dff0c4", r: rand(2, 3.4), kind: "puff" }); }
  }
  player.x = clamp(player.x, player.radius, WORLD.w - player.radius);
  player.y = clamp(player.y, player.radius, WORLD.h - player.radius);
  if (player.dodgeTimer > 0) player.dodgeTimer -= dt;
  updateCamera();

  if (player.hpRegen > 0 && player.hp < player.maxHp) player.hp = Math.min(player.maxHp, player.hp + player.hpRegen * dt);
  if (player.hurtFlash > 0) player.hurtFlash -= dt;
  if (player.contactCd > 0) player.contactCd -= dt;

  // firing (tap/hold anywhere). fireToward() points lastAim at the shot direction.
  player.fireCd -= dt;
  const wt = activeWaterType();
  const tgt = fireTarget();
  let firedThisFrame = false;
  if (wt && tgt && player.fireCd <= 0) { fireToward(wt, tgt.x, tgt.y); player.fireCd = 0.18 / player.fireRateMult; firedThisFrame = true; }
  while (pendingShots.length) { const s = pendingShots.shift(); if (wt) { fireToward(wt, s.x, s.y); firedThisFrame = true; } }
  // facing: gun follows shots; when only moving, gun follows movement; when only shooting, body turns to the shot
  if (movedThisFrame && !firedThisFrame) lastAim = { x: Math.cos(player.face), y: Math.sin(player.face) };
  if (firedThisFrame && !movedThisFrame) player.face = Math.atan2(lastAim.y, lastAim.x);

  // ponds refill
  for (const p of pools) {
    if (p.empty) {
      if (p.raining > 0) { p.raining -= dt; if (p.raining <= 0) { p.empty = false; p.vol = p.max; p.color = p.refillTo; } }
      else { p.cooldown -= dt; if (p.cooldown <= 0) { p.raining = 2.2; p.refillTo = pick(player.colors); } }
    }
  }

  updateEnemies(dt);
  updateEnemyProjectiles(dt);
  updatePlayerProjectiles(dt);
  updateGems(dt);
  updateHeartDrops(dt);
  updateChests(dt);
  updateParticles(dt);
  updateFx(dt);

  if (G.state === "playing" && enemies.length === 0 && spawnQueue.length === 0) waveCleared();
  updateHUD();
}

/* ===========================================================================
   13. FIRING -> water projectiles
   =========================================================================== */
function fireToward(wt, wx, wy) {
  const t = activeTank();
  t.blocks[0].amt -= 0.09;
  if (t.blocks[0].amt <= 0) { t.blocks.shift(); buildTankUI(); }
  // auto-switch to next non-empty tank if current is empty
  if (t.blocks.length === 0 && player.tanks.length > 1) {
    for (let i = 1; i < player.tanks.length; i++) {
      const next = (player.active + i) % player.tanks.length;
      if (player.tanks[next].blocks.length > 0) { player.active = next; buildTankUI(); beep(440, 0.05, "square", 0.08); break; }
    }
  }

  let ang = Math.atan2(wy - player.y, wx - player.x);
  lastAim = { x: Math.cos(ang), y: Math.sin(ang) };
  const f = wt.fx || {};
  const speed = 560 * player.rangeMult;
  const life = 0.62 * player.rangeMult;
  const dmg = 13 * player.damageMult * wt.damageMult;
  const n = player.spread;
  const spreadArc = n > 1 ? 0.28 : 0;
  for (let i = 0; i < n; i++) {
    const a = ang + (n > 1 ? (i / (n - 1) - 0.5) * spreadArc : 0);
    pProj.push({
      x: player.x + Math.cos(a) * (player.radius + 6), y: player.y + Math.sin(a) * (player.radius + 6),
      vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, life, wt, dmg, f,
      pierce: !!f.pierce, homing: !!f.homing, splash: (f.splash || 0) + player.splashBonus,
      r: f.pierce ? 7 : 6, hitSet: new Set(), target: f.homing ? nearestEnemy(player.x, player.y) : null,
    });
  }
  // muzzle puff
  particles.push({ x: player.x + Math.cos(ang) * 16, y: player.y + Math.sin(ang) * 16, vx: Math.cos(ang) * 60, vy: Math.sin(ang) * 60, life: 0.18, max: 0.18, c: wt.color, r: 4, kind: wt.particle });
  if (Math.random() < 0.25) beep(620 + Math.random() * 80, 0.04, "triangle", 0.04);
}

function nearestEnemy(x, y) { let best = null, bd = Infinity; for (const e of enemies) { const d = dist2(x, y, e.x, e.y); if (d < bd) { bd = d; best = e; } } return best; }

function breakShield(e) {
  e.shielded = false;
  for (let k = 0; k < 16; k++) particles.push({ x: e.x, y: e.y, vx: rand(-180, 180), vy: rand(-180, 180), life: rand(0.3, 0.6), max: 0.6, c: "#bfe6ff", r: rand(2, 4), kind: "spark" });
  flashText(e.x, e.y - e.radius - 8, "SHIELD BROKEN", "#bfe6ff");
  beep(150, 0.2, "square", 0.13); G.shake = Math.max(G.shake, 3);
}

function updatePlayerProjectiles(dt) {
  for (let i = pProj.length - 1; i >= 0; i--) {
    const p = pProj[i];
    if (p.homing) {
      if (!p.target || enemies.indexOf(p.target) < 0) p.target = nearestEnemy(p.x, p.y);
      if (p.target) {
        const a = Math.atan2(p.target.y - p.y, p.target.x - p.x), cur = Math.atan2(p.vy, p.vx);
        const na = cur + clamp(((a - cur + Math.PI * 3) % (Math.PI * 2)) - Math.PI, -7 * dt, 7 * dt);
        const sp = Math.hypot(p.vx, p.vy); p.vx = Math.cos(na) * sp; p.vy = Math.sin(na) * sp;
      }
    }
    p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
    particles.push({ x: p.x, y: p.y, vx: 0, vy: 0, life: 0.18, max: 0.18, c: p.wt.color, r: p.r * 0.7, kind: p.wt.particle });

    let dead = p.life <= 0;
    if (!dead) {
      for (const e of enemies) {
        if (p.hitSet.has(e)) continue;
        if (dist(p.x, p.y, e.x, e.y) < e.radius + p.r) {
          // shielder frontal block (unless piercing). Black Water SHATTERS the shield.
          if (e.def && e.def.shield && e.shielded && !p.pierce) {
            const toPlayer = Math.atan2(player.y - e.y, player.x - e.x);
            const diff = Math.abs(((e.facing - toPlayer + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
            if (diff < 1.0) { if (p.wt.key === "black") breakShield(e); dead = true; break; }
          }
          applyHit(e, p.wt, p.dmg, p.vx, p.vy, p.f, p.splash);
          p.hitSet.add(e);
          if (!p.pierce) { dead = true; break; }
        }
      }
    }
    if (dead) { if (onScreen(p.x, p.y)) { addSplat(p.x, p.y + (p.life > 0 ? 8 : 0), p.wt.color, p.life > 0 ? 0.75 : 0.95); for (let k = 0; k < 4; k++) particles.push({ x: p.x, y: p.y, vx: rand(-90, 90), vy: rand(-110, 20), life: 0.28, max: 0.28, c: p.wt.color, r: rand(1.6, 3), kind: p.wt.particle === "beam" ? "stream" : p.wt.particle }); } pProj.splice(i, 1); }
  }
}

function applyHit(e, wt, dmg, vx, vy, f, splashRad) {
  let mult = 1;
  const weak = e.isBoss ? e.weak : e.def.weak, resist = e.isBoss ? e.resist : e.def.resist;
  if (weak && weak.includes(wt.key)) { mult *= 2.0; if (wt.key === "black") dmg *= 3.4; }
  if (resist && resist.includes(wt.key)) mult *= 0.4;

  let eff = f;
  if (f.rainbow) eff = pick([{ burnDps: 22, burnDur: 2 }, { slow: 0.4, slowDur: 1 }, { knockback: 140 }, { chain: 2, chainRange: 140, chainDmg: 0.5 }]);

  damageEnemy(e, dmg * mult, wt);
  e.hurt = 0.08;

  if (eff.burnDps) { e.burnT = Math.max(e.burnT, eff.burnDur); e.burnDps = eff.burnDps; }
  if (eff.poisonDps) { e.poisonT = Math.max(e.poisonT, eff.poisonDur); e.poisonDps = eff.poisonDps; }
  if (eff.slow) { e.slowT = Math.max(e.slowT, eff.slowDur); e.slowFactor = Math.min(e.slowFactor, eff.slow); }
  if (eff.freezeChance && Math.random() < eff.freezeChance) e.stunT = Math.max(e.stunT, eff.freezeDur);
  if (eff.knockback) { const m = Math.hypot(vx, vy) || 1; e.x += vx / m * eff.knockback * 0.02; e.y += vy / m * eff.knockback * 0.02; }
  if (eff.healOnHit) player.hp = Math.min(player.maxHp, player.hp + eff.healOnHit);
  if (splashRad > 0) { for (const o of enemies) if (o !== e && dist(o.x, o.y, e.x, e.y) < splashRad) damageEnemy(o, dmg * (eff.splashFactor || 0.45), wt);
    fx.push({ kind: "boom", x: e.x, y: e.y, r: 0, maxR: splashRad, life: 0.3, max: 0.3, c: wt.color }); }
  if (eff.chain) { let chained = 0, src = e; for (const o of enemies) { if (chained >= eff.chain) break;
    if (o !== e && dist(o.x, o.y, src.x, src.y) < eff.chainRange) { damageEnemy(o, dmg * eff.chainDmg, wt);
      fx.push({ kind: "arc", x1: src.x, y1: src.y, x2: o.x, y2: o.y, life: 0.12, max: 0.12, c: wt.color }); src = o; chained++; } } }
}

function damageEnemy(e, amount, wt) {
  e.hp -= amount;
  if (Math.random() < 0.4) particles.push({ x: e.x + rand(-6, 6), y: e.y + rand(-6, 6), vx: rand(-30, 30), vy: rand(-30, 30), life: 0.25, max: 0.25, c: wt.color, r: 2, kind: "spark" });
  if (e.hp <= 0) killEnemy(e, wt);
}

function killEnemy(e, wt) {
  const i = enemies.indexOf(e); if (i < 0) return;
  enemies.splice(i, 1);
  for (let k = 0; k < (e.isBoss ? 44 : 9); k++) particles.push({ x: e.x, y: e.y, vx: rand(-130, 130), vy: rand(-130, 130), life: rand(0.3, 0.7), max: 0.7, c: e.def.color, r: rand(2, 5), kind: "spark" });

  if (onScreen(e.x, e.y)) { // splash-out
    const puffs = e.isBoss ? 16 : 5; for (let k = 0; k < puffs; k++) particles.push({ x: e.x + rand(-1, 1) * e.radius, y: e.y + rand(-0.6, 0.8) * e.radius, vx: rand(-45, 45), vy: rand(-60, -10), life: rand(0.35, 0.6), max: 0.6, c: "#f4fbff", r: e.radius * rand(0.22, 0.42), kind: "puff" });
    if (e.isBoss) for (let k = 0; k < 4; k++) fx.push({ kind: "boom", x: e.x + rand(-40, 40), y: e.y + rand(-40, 40), r: 0, maxR: 90 + k * 45, life: 0.4 + k * 0.16, max: 0.4 + k * 0.16, c: k % 2 ? "#ffe08a" : e.def.color });
    else { const f = critterFrame(e.def.sprite, e.type, e.def.color, 0, e.vdir || 1); fx.push({ kind: "pop", x: e.x, y: e.y, r: e.radius, life: 0.2, max: 0.2, s: tinted(`c:${e.type}:0:${e.vdir || 1}|p`, f, "#ffffff", 0.95) }); addSplat(e.x, e.y + e.radius * 0.7, e.def.color, clamp(e.radius / 15, 0.8, 1.7)); }
  }

  let xpGain = e.xp;
  if (wt && wt.fx && wt.fx.xpMult) xpGain *= wt.fx.xpMult;

  if (e.isBoss) {
    stats.bosses++; G.shake = 8;
    for (let g = 0; g < 6; g++) dropGem(e.x + rand(-30, 30), e.y + rand(-30, 30), Math.ceil(xpGain / 6), true);
    spawnChest(e.x, e.y, true);
    // boss drops a big heart (+1 max heart)
    heartDrops.push({ x: e.x + rand(-20, 20), y: e.y + rand(-20, 20), big: true, t: 0 });
    // boss always drops a colored chest too
    spawnColoredChest(e.x, e.y);
    beep(160, 0.3, "sawtooth", 0.14);
  } else {
    stats.kills++;
    dropGem(e.x, e.y, xpGain, false);
    // small chance to drop a healing heart
    if (Math.random() < 0.04) heartDrops.push({ x: e.x, y: e.y, big: false, t: 0 });
    // rare colored chest drop
    if (Math.random() < 0.04) spawnColoredChest(e.x, e.y);
    if (e.def.splits) for (let s = 0; s < 2; s++) {
      const t = ENEMY_TYPES.shardling, hpMult = 1 + G.wave * 0.1;
      enemies.push({ type: "shardling", def: t, x: e.x + rand(-12, 12), y: e.y + rand(-12, 12), radius: t.radius,
        hp: t.hp * hpMult, maxHp: t.hp * hpMult, speed: t.speed * (1 + G.wave * 0.02), dmg: t.dmg * (1 + G.wave * 0.05),
        xp: t.xp, burnT: 0, poisonT: 0, slowT: 0, slowFactor: 1, stunT: 0, facing: 0, shootT: 0, hurt: 0, anim: Math.random() * 6.28, isBoss: false });
    }
    if (e.def.bomber) { fx.push({ kind: "boom", x: e.x, y: e.y, r: 0, maxR: 95, life: 0.4, max: 0.4, c: "#ffa83a" });
      if (dist(player.x, player.y, e.x, e.y) < 95) hurtPlayer(e.dmg * 1.4, true); G.shake = 5; }
    if (Math.random() < 0.2 + player.luckyDrops) spawnChest(e.x, e.y, false);
  }
}

/* ===========================================================================
   14. ENEMY UPDATE
   =========================================================================== */
function updateEnemies(dt) {
  if (spawnQueue.length) { spawnTimer -= dt; if (spawnTimer <= 0) { spawnEnemy(spawnQueue.shift()); spawnTimer = Math.max(0.3, 0.85 - G.wave * 0.02); } }

  for (const e of enemies) {
    e.anim += dt;
    if (e.burnT > 0) { e.burnT -= dt; damageEnemy(e, e.burnDps * dt, WATER_TYPES.crimson); if (e.hp <= 0) continue; }
    if (e.poisonT > 0) { e.poisonT -= dt; damageEnemy(e, e.poisonDps * dt, WATER_TYPES.toxic); if (e.hp <= 0) continue; }
    if (e.slowT > 0) e.slowT -= dt; else e.slowFactor = 1;
    if (e.hurt > 0) e.hurt -= dt;
    if (e.stunT > 0) { e.stunT -= dt; continue; }

    const ang = Math.atan2(player.y - e.y, player.x - e.x);
    const sp = e.speed * (e.slowT > 0 ? e.slowFactor : 1);
    if (e.def && e.def.shield) { const d = ((ang - e.facing + Math.PI * 3) % (Math.PI * 2)) - Math.PI; e.facing += clamp(d, -2.0 * dt, 2.0 * dt); }
    else e.facing = ang;

    if (e.isBoss) updateBoss(e, dt, ang, sp);
    else if (e.def.ranged) {
      const d = dist(e.x, e.y, player.x, player.y);
      if (d > 320) { e.x += Math.cos(ang) * sp * dt; e.y += Math.sin(ang) * sp * dt; }
      else if (d < 220) { e.x -= Math.cos(ang) * sp * dt; e.y -= Math.sin(ang) * sp * dt; }
      e.shootT -= dt; if (e.shootT <= 0) { e.shootT = 2.4; fireEnemyProj(e, ang, 200, e.dmg); }
    } else { e.x += Math.cos(ang) * sp * dt; e.y += Math.sin(ang) * sp * dt; }

    if (dist(e.x, e.y, player.x, player.y) < e.radius + player.radius && player.dashTimer <= 0 && player.contactCd <= 0) {
      hurtPlayer(e.dmg * (e.isBoss ? 0.8 : 0.35), false); player.contactCd = 0.65;
    }
  }
}

function updateBoss(e, dt, ang, sp) {
  e.atkT -= dt;
  if (e.pattern === "charge") {
    if (e.charging) { e.x += e.cvx * dt; e.y += e.cvy * dt; e.chargeT -= dt;
      if (e.chargeT <= 0) { e.charging = false; fx.push({ kind: "boom", x: e.x, y: e.y, r: 0, maxR: 150, life: 0.5, max: 0.5, c: "#a08aff" }); if (dist(player.x, player.y, e.x, e.y) < 160) hurtPlayer(e.dmg, true); G.shake = 7; } }
    else { e.x += Math.cos(ang) * sp * dt; e.y += Math.sin(ang) * sp * dt;
      if (e.atkT <= 0) { e.atkT = 3.5; e.charging = true; e.chargeT = 0.7; e.cvx = Math.cos(ang) * 520; e.cvy = Math.sin(ang) * 520; beep(140, 0.2, "sawtooth", 0.12); } }
  } else {
    const d = dist(e.x, e.y, player.x, player.y);
    if (d > 260) { e.x += Math.cos(ang) * sp * dt; e.y += Math.sin(ang) * sp * dt; }
    if (e.atkT <= 0) {
      if (e.pattern === "spread") { for (let i = -3; i <= 3; i++) fireEnemyProj(e, ang + i * 0.22, 230, e.dmg * 0.5); e.atkT = 2.4; }
      else if (e.pattern === "radial") { for (let i = 0; i < 16; i++) fireEnemyProj(e, i / 16 * Math.PI * 2, 190, e.dmg * 0.5); e.atkT = 3.0; if (enemies.filter(x => !x.isBoss).length < 8) spawnQueue.push("bat", "bat"); }
      else if (e.pattern === "orbs") { for (let i = -1; i <= 1; i++) { const o = fireEnemyProj(e, ang + i * 0.3, 150, e.dmg * 0.6); o.homing = true; } e.atkT = 1.9; }
      else if (e.pattern === "spiral") { e.spiralA += 0.55; for (let i = 0; i < 5; i++) fireEnemyProj(e, e.spiralA + i / 5 * Math.PI * 2, 165, e.dmg * 0.45); e.atkT = 0.5; }
      else if (e.pattern === "summon") { for (let i = -2; i <= 2; i++) fireEnemyProj(e, ang + i * 0.28, 210, e.dmg * 0.5); if (enemies.filter(x => !x.isBoss).length < 12) spawnQueue.push("blobling", "mushroom"); e.atkT = 2.8; }
      beep(180, 0.15, "square", 0.1);
    }
  }
  e.x = clamp(e.x, e.radius, WORLD.w - e.radius); e.y = clamp(e.y, e.radius, WORLD.h - e.radius);
}

function fireEnemyProj(e, ang, speed, dmg) {
  const p = { x: e.x, y: e.y, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, life: 5, dmg, r: e.isBoss ? 9 : 6, c: e.isBoss ? "#ff6a8a" : "#c08bff", homing: false };
  eProj.push(p); return p;
}
function updateEnemyProjectiles(dt) {
  for (let i = eProj.length - 1; i >= 0; i--) {
    const p = eProj[i];
    if (p.homing) { const a = Math.atan2(player.y - p.y, player.x - p.x), cur = Math.atan2(p.vy, p.vx); const na = cur + clamp(((a - cur + Math.PI * 3) % (Math.PI * 2)) - Math.PI, -2 * dt, 2 * dt); const sp = Math.hypot(p.vx, p.vy); p.vx = Math.cos(na) * sp; p.vy = Math.sin(na) * sp; }
    p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
    if (dist(p.x, p.y, player.x, player.y) < player.radius + p.r && player.dashTimer <= 0) { hurtPlayer(p.dmg, false); eProj.splice(i, 1); continue; }
    if (p.life <= 0) eProj.splice(i, 1);
  }
}

/* ===========================================================================
   15. PLAYER DAMAGE / XP / GEMS
   =========================================================================== */
function hurtPlayer(amount, big) {
  const wt = activeWaterType();
  let red = player.damageReduction;
  if (wt && wt.fx && wt.fx.armorWhileActive) red = Math.min(0.85, red + wt.fx.armorWhileActive);
  amount *= (1 - red);
  player.hp -= amount; player.hurtFlash = 0.25;
  G.shake = Math.max(G.shake, big ? 7 : 3);
  beep(big ? 110 : 200, 0.12, "square", 0.1);
  if (player.hp <= 0) { player.hp = 0; gameOver(); }
}

function gainXp(amount) {
  player.xp += amount;
  while (player.xp >= player.xpNext) {
    player.xp -= player.xpNext; player.level++;
    player.xpNext = Math.floor(16 * Math.pow(1.28, player.level - 1));
    const inc = player.maxHp * 0.025; player.maxHp += inc; player.hp = Math.min(player.maxHp, player.hp + inc);
    player.damageMult *= 1.03; player.speed *= 1.02;
    flashText(player.x, player.y - 38, "LEVEL UP", "#ffd24a");
    beep(700, 0.1, "triangle", 0.1); beep(950, 0.12, "triangle", 0.09);
  }
}

function dropGem(x, y, value, big) { gems.push({ x, y, value, big, t: Math.random() * 6.28 }); }

function updateHeartDrops(dt) {
  for (let i = heartDrops.length - 1; i >= 0; i--) {
    const h = heartDrops[i]; h.t += dt;
    const d = dist(h.x, h.y, player.x, player.y);
    if (d < player.pickupRadius) { const a = Math.atan2(player.y - h.y, player.x - h.x), pull = 200; h.x += Math.cos(a) * pull * dt; h.y += Math.sin(a) * pull * dt; }
    if (d < player.radius + 14) {
      if (h.big) { player.maxHp += 20; player.hp = Math.min(player.maxHp, player.hp + 40); flashText(player.x, player.y - 34, "+1 MAX HEART", "#ff5a6b"); }
      else { player.hp = Math.min(player.maxHp, player.hp + 20); flashText(player.x, player.y - 34, "+HEAL", "#ff8a96"); }
      heartDrops.splice(i, 1); beep(660, 0.08, "sine", 0.08);
    }
  }
}
function updateGems(dt) {
  for (let i = gems.length - 1; i >= 0; i--) {
    const g = gems[i]; g.t += dt;
    const d = dist(g.x, g.y, player.x, player.y);
    if (d < player.pickupRadius) { const a = Math.atan2(player.y - g.y, player.x - g.x), pull = 240 + (player.pickupRadius - d) * 4; g.x += Math.cos(a) * pull * dt; g.y += Math.sin(a) * pull * dt; }
    if (d < player.radius + 10) { gainXp(g.value); gems.splice(i, 1); beep(900 + Math.random() * 120, 0.04, "sine", 0.05); }
  }
}

/* ===========================================================================
   16. CHESTS & LOOT
   =========================================================================== */
function spawnChest(x, y, boss) { chests.push({ x, y, t: 0, boss, requiredType: null }); }

// ---- Colored chests: require specific water type to open ----
function pickColoredChestType() {
  // only types the player can actually obtain right now: unlocked base colors
  // plus recipes whose two ingredients are both unlocked (chests persist, so
  // an impossible requirement would clog the map forever)
  const base = player.colors.filter(k => COLORS[k]);
  const craftable = RECIPES.filter(r => r.pair.every(k => player.colors.includes(k))).map(r => r.output.key);
  return pick([...base, ...craftable]);
}
const MAX_COLORED_CHESTS = 6;
function spawnColoredChest(x, y) {
  // colored chests linger until opened — stop spawning once the map is crowded
  if (chests.filter(c => c.requiredType).length >= MAX_COLORED_CHESTS) return;
  const req = pickColoredChestType();
  chests.push({ x: x + rand(-20, 20), y: y + rand(-20, 20), t: 0, boss: false, requiredType: req });
}

function updateChests(dt) {
  for (let i = chests.length - 1; i >= 0; i--) {
    const c = chests[i]; c.t += dt;
    if (dist(c.x, c.y, player.x, player.y) < player.radius + (c.requiredType ? 26 : 20)) {
      if (c.requiredType) {
        // colored chest: check if active tank's next shot matches
        const t = activeTank();
        const wt = t.blocks.length ? t.blocks[0].type : null;
        if (wt === c.requiredType) {
          collectColoredChest(c);
          chests.splice(i, 1);
        } else {
          // show hint of what's needed
          if (!c.hintCd || c.hintCd <= 0) {
            const needed = WATER_TYPES[c.requiredType];
            flashText(c.x, c.y - 24, "Needs: " + (needed ? needed.name : c.requiredType), needed ? needed.color : "#fff");
            beep(180, 0.1, "square", 0.06);
            c.hintCd = 1.5;
          }
        }
      } else {
        collectChest(c, c.boss); chests.splice(i, 1);
      }
    }
    if (c.hintCd > 0) c.hintCd -= dt;
  }
}
function collectChest(c, boss) {
  const recipeWeight = clamp(0.75 - G.wave * 0.04, 0.2, 0.75);
  let gave = (Math.random() < recipeWeight) ? giveRecipePage() : false;
  if (!gave) gave = revealRandomMonster();
  if (!gave) giveRecipePage();
  beep(880, 0.08, "sine", 0.1); beep(1100, 0.08, "sine", 0.08);
  flashText(c.x, c.y - 20, "LOOT", "#ffd24a");
}
function collectColoredChest(c) {
  const wtInfo = WATER_TYPES[c.requiredType];
  const col = wtInfo ? wtInfo.color : "#ffd24a";
  // premium rewards: multiple pages + XP + heart
  let gave = 0;
  for (let i = 0; i < 2; i++) { if (giveRecipePage()) gave++; }
  for (let i = 0; i < 2; i++) { if (revealRandomMonster()) gave++; }
  if (!gave) giveRecipePage();
  // bonus XP gems
  for (let i = 0; i < 4; i++) dropGem(c.x + rand(-20, 20), c.y + rand(-20, 20), Math.ceil(12 + G.wave * 3), true);
  // bonus heal heart (sometimes)
  if (Math.random() < 0.5) heartDrops.push({ x: c.x + rand(-14, 14), y: c.y + rand(-14, 14), big: false, t: 0 });
  beep(660, 0.1, "triangle", 0.12); beep(880, 0.1, "triangle", 0.1); beep(1100, 0.1, "triangle", 0.08);
  G.shake = Math.max(G.shake, 4);
  flashText(c.x, c.y - 26, "RARE LOOT", col);
}
function giveRecipePage() {
  const un = RECIPES.filter(r => !cookbook.has(r.key)); if (!un.length) return false;
  const r = pick(un); cookbook.add(r.key); flashText(player.x, player.y - 30, "Recipe: " + r.name, r.output.color); return true;
}
function revealRandomMonster() {
  const regs = Object.keys(ENEMY_TYPES).filter(k => !ENEMY_TYPES[k].hidden && !monstro.has(k));
  const bs = BOSS_TYPES.filter(b => !monstroBoss.has(b.name));
  const all = [...regs.map(k => ({ t: "r", k })), ...bs.map(b => ({ t: "b", k: b.name }))]; if (!all.length) return false;
  const e = pick(all);
  if (e.t === "r") { monstro.add(e.k); flashText(player.x, player.y - 30, "Logged: " + ENEMY_TYPES[e.k].name, "#9ac6ff"); }
  else { monstroBoss.add(e.k); flashText(player.x, player.y - 30, "Logged: " + e.k, "#ff9aa6"); }
  return true;
}

/* ===========================================================================
   17. PARTICLES & FX
   =========================================================================== */
function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i]; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
    if (p.kind === "snow" || p.kind === "leaf" || p.kind === "blob") p.vy += 60 * dt;
    if (p.life <= 0) particles.splice(i, 1);
  }
  if (particles.length > 700) particles.splice(0, particles.length - 700);
}
function updateFx(dt) {
  for (let i = fx.length - 1; i >= 0; i--) { const e = fx[i]; e.life -= dt;
    if (e.kind === "boom") e.r = e.maxR * (1 - e.life / e.max);
    if (e.kind === "text") e.y -= 26 * dt;
    if (e.life <= 0) fx.splice(i, 1); }
  for (let i = splats.length - 1; i >= 0; i--) if ((splats[i].life -= dt) <= 0) splats.splice(i, 1);
}
function flashText(x, y, text, color) { fx.push({ kind: "text", x, y, text, c: color, life: 1.1, max: 1.1 }); }
function banner(text) { const el = document.getElementById("wave-banner"); el.textContent = text; el.classList.remove("hidden"); el.style.animation = "none"; void el.offsetWidth; el.style.animation = ""; }

/* ===========================================================================
   18. WAVE CLEAR / CARDS / GAME OVER
   =========================================================================== */
// colored chests stay on the map until opened; only plain chests are swept away
function waveCleared() { stats.wavesSurvived = G.wave; chests = chests.filter(c => c.requiredType); eProj = []; G.state = "cards"; showCards(); }

function buildDeck() {
  const eligible = ENHANCEMENTS.filter(e => (!e.avail || e.avail(player)) && (player.enhCounts ? (player.enhCounts[e.id] || 0) : 0) < (e.max || Infinity));
  const ids = [];
  for (const e of eligible) { const w = e.weight || 1; for (let i = 0; i < w; i++) ids.push(e.id); }
  enhDeck = shuffle(ids);
}
function drawCards(n) {
  if (!player.enhCounts) player.enhCounts = {};
  const out = []; let guard = 0;
  while (out.length < n && guard++ < 120) {
    if (!enhDeck.length) buildDeck(); if (!enhDeck.length) break;
    const id = enhDeck.shift(); const e = ENHANCEMENTS.find(x => x.id === id);
    if (!e) continue; if (e.avail && !e.avail(player)) continue;
    if ((player.enhCounts[id] || 0) >= (e.max || Infinity)) continue; if (out.includes(e)) continue;
    out.push(e);
  }
  return out;
}
let pendingEnh = null; // enhancement waiting for confirm
function showCards() {
  pendingEnh = null;
  const cardsEl = document.getElementById("cards"); cardsEl.innerHTML = "";
  hide("card-confirm");
  const cards = drawCards(3);
  if (!cards.length) { resumeAfterCards(); return; }
  for (const e of cards) {
    const div = document.createElement("div"); div.className = "card " + e.cat;
    const catName = e.cat === "off" ? "OFFENSE" : e.cat === "def" ? "DEFENSE" : "UTILITY";
    div.innerHTML = `<div class="card-icon">${icon(e.id)}</div><div class="card-cat">${catName}</div><div class="card-name">${e.name}</div><div class="card-desc">${e.desc}</div>`;
    div.onclick = () => selectCard(e, div);
    cardsEl.appendChild(div);
  }
  show("card-select");
  // prevent accidental click from ongoing firing
  cardsEl.style.pointerEvents = "none";
  setTimeout(() => { cardsEl.style.pointerEvents = "auto"; }, 600);
}
function selectCard(enh, el) {
  pendingEnh = enh;
  // highlight selected, dim others
  const allCards = document.getElementById("cards").children;
  for (const c of allCards) { c.classList.toggle("selected", c === el); c.classList.toggle("dimmed", c !== el); }
  document.getElementById("card-confirm-name").textContent = enh.name;
  show("card-confirm");
  beep(420, 0.06, "sine", 0.08);
}
function confirmCard() {
  if (!pendingEnh) return;
  pendingEnh.apply(player);
  player.enhCounts[pendingEnh.id] = (player.enhCounts[pendingEnh.id] || 0) + 1;
  beep(600, 0.08, "triangle", 0.1);
  buildTankUI();
  pendingEnh = null;
  resumeAfterCards();
}
function cancelCard() {
  pendingEnh = null;
  hide("card-confirm");
  const allCards = document.getElementById("cards").children;
  for (const c of allCards) c.classList.remove("selected", "dimmed");
  beep(260, 0.06, "sine", 0.06);
}
function resumeAfterCards() { hide("card-select"); G.state = "playing"; nextWave(); }

function gameOver() {
  G.state = "gameover"; hide("hud");
  if (bookOpen) { bookOpen = false; hide("book-overlay"); }
  if (G.wave > G.bestWave) G.bestWave = G.wave;
  const goTitle = document.querySelector(".go-title");
  if (goTitle) goTitle.textContent = "GAME OVER";
  document.getElementById("go-stats").innerHTML =
  `Reached: <b>Wave ${G.wave}</b><br>Waves cleared: <b>${stats.wavesSurvived}</b><br>Enemies slain: <b>${stats.kills}</b><br>Bosses felled: <b>${stats.bosses}</b><br>Time alive: <b>${stats.time.toFixed(0)}s</b><br>Water types found: <b>${cookbook.size} / ${RECIPES.length}</b>`;
  show("game-over");
  beep(200, 0.4, "sawtooth", 0.14); beep(120, 0.6, "sawtooth", 0.12);
}
function fmtTime(s) { const m = Math.floor(s / 60), sec = Math.floor(s % 60); return m > 0 ? `${m}m ${sec}s` : `${sec}s`; }

/* ===========================================================================
   19. HUD / TANK UI
   =========================================================================== */
function show(id) { document.getElementById(id).classList.remove("hidden"); }
function hide(id) { document.getElementById(id).classList.add("hidden"); }

// one unit of water in the glass tube: the bottom one shrinks as it is fired
function paintCell(cell, b, cap) {
  const key = b ? b.type + Math.round(clamp(b.amt, 0, 1) * 12) : "";
  if (cell.dataset.k === key) return; cell.dataset.k = key; cell.className = "tank-cell" + (b ? " filled" : "");
  cell.style.height = b ? 100 / cap * clamp(b.amt, 0, 1) + "%" : "0"; cell.style.backgroundColor = b ? (b.type === "black" ? "#4b4266" : waterColorHex(b.type)) : "";
}
function buildTankUI() {
  const wrap = document.getElementById("tanks"); wrap.innerHTML = "";
  player.tanks.forEach((t, ti) => {
    const tank = document.createElement("div"); tank.className = "tank" + (ti === player.active ? " active" : "");
    tank.onclick = () => { player.active = ti; buildTankUI(); };
    const label = document.createElement("div"); label.className = "tank-label"; label.textContent = player.tanks.length > 1 ? ti + 1 : "";
    const blocksEl = document.createElement("div"); blocksEl.className = "tank-blocks";
    for (let i = 0; i < t.cap; i++) { const cell = document.createElement("div"); paintCell(cell, t.blocks[i], t.cap); blocksEl.appendChild(cell); }
    const mix = document.createElement("button"); mix.className = "mix-btn"; mix.textContent = "MIX";
    mix.onclick = ev => { ev.stopPropagation(); tryMix(ti); };
    tank.appendChild(label); tank.appendChild(blocksEl); tank.appendChild(mix); wrap.appendChild(tank);
  });
  document.getElementById("switch-tank-btn").classList.toggle("hidden", player.tanks.length < 2);
}

let lastHeartsKey = "";
function updateHUD() {
  // Hearts display
  const HP_PER_HEART = 20;
  const maxH = Math.ceil(player.maxHp / HP_PER_HEART);
  const fullH = Math.floor(player.hp / HP_PER_HEART);
  const partAmt = player.hp % HP_PER_HEART;
  const hk = fullH + "," + maxH + "," + Math.floor(partAmt);
  if (hk !== lastHeartsKey) {
    lastHeartsKey = hk;
    let html = "";
    for (let i = 0; i < maxH; i++) {
      const k = i < fullH ? 100 : i === fullH ? Math.max(partAmt > 0 ? 22 : 0, partAmt / HP_PER_HEART * 100) : 0;
      html += `<span class="heart"><i style="width:${k.toFixed(0)}%"></i></span>`;
    }
    document.getElementById("hearts").innerHTML = html;
  }
  document.getElementById("xp-fill").style.width = clamp(player.xp / player.xpNext * 100, 0, 100) + "%";
  document.getElementById("level-text").textContent = "LV " + player.level;

  const near = nearestPool(); const t = activeTank();
  document.getElementById("pump-btn").classList.toggle("hidden", !(near && tankCount(t) < t.cap));
  const dodgeBtn = document.getElementById("dodge-btn");
  dodgeBtn.classList.toggle("hidden", !player.canDodge);
  dodgeBtn.classList.toggle("cooling", player.dodgeTimer > 0);

  const wrap = document.getElementById("tanks");
  player.tanks.forEach((tk, ti) => {
    const tankEl = wrap.children[ti]; if (!tankEl) return;
    const cells = tankEl.querySelector(".tank-blocks").children;
    for (let i = 0; i < tk.cap; i++) paintCell(cells[i], tk.blocks[i], tk.cap);
  });
}

/* ===========================================================================
   20. BOOK
   =========================================================================== */
let bookOpen = false, bookTab = "cookbook";
function toggleBook() {
  if (G.state !== "playing" && G.state !== "book") return;
  bookOpen = !bookOpen;
  document.getElementById("book-overlay").classList.toggle("hidden", !bookOpen);
  if (bookOpen) { G.state = "book"; renderBook(); }
  else { G.state = "playing"; }
}
function setTab(tab) {
  bookTab = tab;
  document.getElementById("tab-cookbook").classList.toggle("active", tab === "cookbook");
  document.getElementById("tab-monstro").classList.toggle("active", tab === "monstro");
  const c = document.getElementById("book-content"); c.classList.remove("turning"); void c.offsetWidth; c.classList.add("turning");
  renderBook(); beep(420, 0.05, "sine", 0.06);
}
// ---- Monster preview rendering ----
const monsterPreviews = {};
// portrait as a data URL; unknown = dark silhouette. key is an enemy type, or "boss_<name>"
function monsterArt(key, def, size, unknown) {
  const id = key + size + unknown; if (monsterPreviews[id]) return monsterPreviews[id];
  const c = document.createElement("canvas"); c.width = c.height = size * 2; const g = c.getContext("2d"); g.setTransform(2, 0, 0, 2, size, size);
  const boss = key.startsWith("boss_"), d = boss ? null : CRITTERS[def.sprite];
  paintInto(g, () => {
    if (boss) { ctx.translate(def.sprite === "shell" ? -size * 0.06 : 0, size * (def.sprite === "sovereign" ? 0.12 : 0.07)); drawBossSprite({ anim: 0.9, vdir: 1, def }, size * 0.27); }
    else { const r = size * 0.44 / Math.max(d.ext[0], d.ext[1]); ctx.translate(0, size * 0.05); ctx.scale(r, r); INK = 1.5 / r; LX = 1; d.draw(0.1, def.color, key); }
  });
  if (unknown) { g.globalCompositeOperation = "source-atop"; g.fillStyle = "#8fa9bd"; g.fillRect(-size, -size, size * 2, size * 2); }
  return (monsterPreviews[id] = c.toDataURL());
}

function renderBook() {
  const c = document.getElementById("book-content");
  if (bookTab === "cookbook") {
    let html = "";
    // discovered first, then locked
    const discovered = RECIPES.filter(r => cookbook.has(r.key));
    const locked = RECIPES.filter(r => !cookbook.has(r.key));
    for (const r of discovered) { const o = r.output; html += `<div class="entry"><div class="art">${flaskIcon(o.color)}</div><div><h3>${o.name}</h3><p class="formula">${dropIcon(r.pair[0])}<b>+</b>${dropIcon(r.pair[1])}<span>${r.hint}</span></p><p>${o.desc}</p></div></div>`; }
    for (const r of locked) { html += `<div class="entry locked"><div class="art">${flaskIcon("#a9bccb")}</div><div><h3>???</h3><p>Mix it, or find a Recipe Page.</p></div></div>`; }
    html += `<div class="entry"><div class="art">${flaskIcon("#4b4266")}</div><div><h3>Black Water</h3><p class="formula"><span>Any mix with no matching recipe</span></p><p>${WATER_TYPES.black.desc}</p></div></div>`;
    c.innerHTML = html;
  } else {
    let html = "";
    const monsterKeys = ["bat", "spider", "mushroom", "slime", "blobling", "knight", "toad"];
    // discovered first, then locked
    const knownM = monsterKeys.filter(k => monstro.has(k));
    const unknownM = monsterKeys.filter(k => !monstro.has(k));
    const knownB = BOSS_TYPES.filter(b => monstroBoss.has(b.name));
    const unknownB = BOSS_TYPES.filter(b => !monstroBoss.has(b.name));
    for (const k of knownM) { const t = ENEMY_TYPES[k]; html += `<div class="entry"><img class="art" alt="" src="${monsterArt(k, t, 84, false)}"><div><h3>${t.name}</h3><p>HP ~${t.hp} · Speed ${t.speed} · Contact ${t.dmg}</p><p>${weakTags(t.weak, t.resist)}</p><p>${t.notes}</p></div></div>`; }
    for (const b of knownB) { html += `<div class="entry boss"><img class="art" alt="" src="${monsterArt("boss_" + b.name, b, 84, false)}"><div><h3>${b.name}${icon("crown")}</h3><p>HP ~${b.hp} · BOSS</p><p>${weakTags(b.weak, b.resist)}</p><p>${b.notes}</p></div></div>`; }
    for (const k of unknownM) { html += `<div class="entry locked"><img class="art" alt="" src="${monsterArt(k, ENEMY_TYPES[k], 84, true)}"><div><h3>???</h3><p>Find a Monstropedia Page.</p></div></div>`; }
    for (const b of unknownB) { html += `<div class="entry locked"><img class="art" alt="" src="${monsterArt("boss_" + b.name, b, 84, true)}"><div><h3>??? (Boss)</h3><p>A great shadow looms, undocumented.</p></div></div>`; }
    c.innerHTML = html;
  }
}
function weakTags(weak, resist) {
  const wn = (weak || []).map(k => WATER_TYPES[k] ? WATER_TYPES[k].name : k);
  const rn = (resist || []).map(k => k === "frontal" ? "frontal hits" : (WATER_TYPES[k] ? WATER_TYPES[k].name : k));
  let s = ""; if (wn.length) s += `<span class="tag weak">WEAK: ${wn.join(", ")}</span> `; if (rn.length) s += `<span class="tag resist">RESIST: ${rn.join(", ")}</span>`; return s;
}

/* ===========================================================================
   21. ART  —  everything on screen is drawn here, no image files.
   Look: glossy cartoon, dark ink outlines, light from the top-left (same
   family as the flask icon). Creatures are painted once into cached frames;
   only the hero and the current boss are redrawn live.
   =========================================================================== */
const TAU = Math.PI * 2;
let VT = 0;            // visual clock: keeps running in menus too
let INK = 1.6;         // outline width in the current local units
let LX = 1;            // light side: flips together with mirrored drawings
const FONT_UI = '"Aqua UI", "Trebuchet MS", sans-serif';
const FONT_BIG = '"Aqua Title", "Aqua UI", "Trebuchet MS", sans-serif';

const PAL_DAY = {
  base: "#4a9159", dk: "#3f8152", dk2: "#36724c", lt: "#5aa261", lt2: "#6bb068",
  blade: "#8fcb74", bladeDk: "#2f6a47",
  path: "#b9945f", pathDk: "#8f7048", pathLt: "#cdae7a", pathEdge: "#3a7349",
  mud: "#6b5236", sand: "#d8bd84", outside: "#1c4a3a",
  leaf: ["#3da35a", "#2d8f6a", "#7cb342"], blossom: "#ff9ec4", pine: "#2a7d63", trunk: "#8a5a34",
  petal: ["#ffd95a", "#ff9ecb", "#ff8a6b", "#d8f0ff"], rock: "#8d98a8",
};
let PAL = PAL_DAY;

// ---- colour maths (shadows drift toward ink blue, lights toward warm cream) ----
const _rgb = new Map();
function rgbOf(c) {
  let v = _rgb.get(c); if (v) return v;
  if (c[0] === "#") { const h = c.length === 4 ? c.slice(1).split("").map(x => x + x).join("") : c.slice(1); v = [0, 2, 4].map(i => parseInt(h.substr(i, 2), 16)); }
  else v = (c.match(/[\d.]+/g) || [0, 0, 0]).slice(0, 3).map(Number);
  _rgb.set(c, v); return v;
}
const _mix = new Map();
function mixc(a, b, t) {
  const k = a + b + t; let v = _mix.get(k); if (v) return v;
  const A = rgbOf(a), B = rgbOf(b);
  v = "rgb(" + A.map((x, i) => Math.round(x + (B[i] - x) * t)).join(",") + ")";
  if (_mix.size > 4000) _mix.clear();
  _mix.set(k, v); return v;
}
const shade = (c, t) => mixc(c, "#160f3a", t);
const tintc = (c, t) => mixc(c, "#fffbe6", t);
const alpha = (c, a) => { const v = rgbOf(c); return `rgba(${v[0]},${v[1]},${v[2]},${a})`; };

// ---- path + ink toolkit ----
function ell(x, y, rx, ry, rot = 0) { const p = new Path2D(); p.ellipse(x, y, Math.abs(rx), Math.abs(ry === undefined ? rx : ry), rot, 0, TAU); return p; }
function poly(pts, open) { const p = new Path2D(); pts.forEach((q, i) => i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1])); if (!open) p.closePath(); return p; }
function svg(d) { return new Path2D(d); }
function rrect(x, y, w, h, r) {
  const p = new Path2D(); r = Math.min(r, w / 2, h / 2);
  p.moveTo(x + r, y); p.arcTo(x + w, y, x + w, y + h, r); p.arcTo(x + w, y + h, x, y + h, r); p.arcTo(x, y + h, x, y, r); p.arcTo(x, y, x + w, y, r); p.closePath(); return p;
}
// closed smooth curve through points
function smooth(pts) {
  const p = new Path2D(), n = pts.length;
  p.moveTo((pts[0][0] + pts[n - 1][0]) / 2, (pts[0][1] + pts[n - 1][1]) / 2);
  for (let i = 0; i < n; i++) { const c = pts[i], q = pts[(i + 1) % n]; p.quadraticCurveTo(c[0], c[1], (c[0] + q[0]) / 2, (c[1] + q[1]) / 2); }
  p.closePath(); return p;
}
// bumpy round outline (bushes, tree crowns, fur)
function scallop(x, y, rx, ry, n, bump, rot = 0) {
  const p = new Path2D();
  for (let i = 0; i <= n; i++) {
    const a = i / n * TAU + rot, px = x + Math.cos(a) * rx, py = y + Math.sin(a) * ry;
    if (!i) { p.moveTo(px, py); continue; }
    const m = a - Math.PI / n, k = 1 + bump; p.quadraticCurveTo(x + Math.cos(m) * rx * k, y + Math.sin(m) * ry * k, px, py);
  }
  p.closePath(); return p;
}
// fills only the part of the clipped shape that falls outside its shifted copy
function crescent(p, dx, dy, col) {
  const inv = new Path2D(), m = 110 * INK; inv.rect(-m, -m, m * 2, m * 2); // kept small: huge coordinates break the curves
  inv.addPath(p, new DOMMatrix([1, 0, 0, 1, dx, dy]));
  ctx.fillStyle = col; ctx.fill(inv, "evenodd");
}
/* the basic brush: outline outside, flat colour, shadow bottom-right, light top-left
   o: lw, line (null = none), sh (shadow depth), hi (light depth), fill, dark, lite */
function ink(p, col, o = {}) {
  ctx.lineJoin = "round"; ctx.lineCap = "round";
  if (o.line !== null) { ctx.strokeStyle = o.line || shade(col, 0.78); ctx.lineWidth = (o.lw || INK) * 2; ctx.stroke(p); }
  ctx.fillStyle = o.fill || col; ctx.fill(p);
  if (o.sh || o.hi) {
    ctx.save(); ctx.clip(p);
    if (o.sh) crescent(p, -o.sh * LX, -o.sh * 1.1, o.dark || alpha(shade(col, 0.55), 0.62));
    if (o.hi) crescent(p, o.hi * LX, o.hi * 1.1, o.lite || alpha(tintc(col, 0.6), 0.8));
    ctx.restore();
  }
}
function gloss(x, y, rx, ry, rot = -0.5, a = 0.65) { ctx.fillStyle = `rgba(255,255,255,${a})`; ctx.fill(ell(x * LX, y, rx, ry, rot * LX)); }
function stroke(p, col, w) { ctx.lineJoin = "round"; ctx.lineCap = "round"; ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke(p); }
// rounded limb through points, outlined
function limb(pts, w, col, lineCol) {
  const p = new Path2D(); p.moveTo(pts[0][0], pts[0][1]);
  if (pts.length === 2) p.lineTo(pts[1][0], pts[1][1]);
  else for (let i = 1; i < pts.length - 1; i++) { const e = i === pts.length - 2 ? pts[i + 1] : [(pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2]; p.quadraticCurveTo(pts[i][0], pts[i][1], e[0], e[1]); }
  stroke(p, lineCol || shade(col, 0.78), w + INK * 2); stroke(p, col, w);
  ctx.save(); ctx.translate(-w * 0.16 * LX, -w * 0.2); stroke(p, alpha(tintc(col, 0.5), 0.7), w * 0.28); ctx.restore();
}
function mirror(fn) { for (const s of [-1, 1]) { ctx.save(); ctx.scale(s, 1); LX *= s; fn(s); LX *= s; ctx.restore(); } }
/* eye. o: iris, look [x,y], lid 0..1 (upper lid), ang (+ = angry when mirrored), skin (lid colour), glow */
function peep(x, y, s, o = {}) {
  const ball = ell(x, y, s, s * 1.08);
  if (o.glow) { ctx.fillStyle = alpha(o.glow, 0.35); ctx.fill(ell(x, y, s * 1.8)); }
  ink(ball, o.white || "#ffffff", { line: o.line || "#1b1236", lw: Math.min(INK, s * 0.35) });
  ctx.save(); ctx.clip(ball);
  const l = o.look || [0.22, 0.12];
  ctx.fillStyle = o.iris || "#241542"; ctx.fill(ell(x + l[0] * s, y + l[1] * s, s * 0.58, s * 0.68));
  if (o.pupil) { ctx.fillStyle = o.pupil; ctx.fill(ell(x + l[0] * s, y + l[1] * s, s * 0.22, s * 0.5)); }
  ctx.fillStyle = "#fff"; ctx.fill(ell(x + (l[0] - 0.2 * LX) * s, y + (l[1] - 0.28) * s, s * 0.2));
  if (o.lid) {
    const k = -s * 1.2 + o.lid * s * 1.6, d = -(o.ang || 0) * s; // slant: inner corner low = cross
    ctx.fillStyle = o.skin || "#444"; ctx.fill(poly([[x - s * 1.3, y - s * 1.5], [x + s * 1.3, y - s * 1.5], [x + s * 1.3, y + k - d], [x - s * 1.3, y + k + d]]));
    stroke(poly([[x - s * 1.3, y + k + d], [x + s * 1.3, y + k - d]], true), o.line || "#1b1236", Math.min(INK, s * 0.35));
  }
  ctx.restore();
}
function inkText(text, x, y, size, col, o = {}) {
  ctx.font = `${o.weight || 700} ${size}px ${o.big ? FONT_BIG : FONT_UI}`; ctx.textAlign = o.align || "center"; ctx.textBaseline = "alphabetic";
  ctx.lineJoin = "round"; ctx.strokeStyle = o.line || "#14183a"; ctx.lineWidth = o.lw || Math.max(3, size * 0.26);
  ctx.strokeText(text, x, y); ctx.fillStyle = col; ctx.fillText(text, x, y);
}

// ---- sprite cache ----
let artCache = new Map(), artDPR = 0;
function flushArt() { artCache.clear(); chunkCache.clear(); }
function paintInto(c2d, fn) { const saved = ctx, i = INK, l = LX; ctx = c2d; try { fn(); } finally { ctx = saved; INK = i; LX = l; } }
// bakes draw() (origin = centre) into a w×h logical-pixel sprite; k = extra resolution
function bake(key, w, h, draw, k = 1) {
  const id = k === 1 ? key : key + "@" + k; let s = artCache.get(id); if (s) return s;
  const c = document.createElement("canvas"), q = DPR * k;
  c.width = Math.ceil(w * q); c.height = Math.ceil(h * q);
  const g = c.getContext("2d"); g.setTransform(q, 0, 0, q, c.width / 2, c.height / 2);
  paintInto(g, draw);
  s = { c, w, h }; artCache.set(id, s); return s;
}
// recoloured copy of a sprite: hit flash, ice, silhouettes
function tinted(key, base, col, a) {
  let s = artCache.get(key); if (s) return s;
  const c = document.createElement("canvas"); c.width = base.c.width; c.height = base.c.height;
  const g = c.getContext("2d"); g.drawImage(base.c, 0, 0); g.globalCompositeOperation = "source-atop"; g.globalAlpha = a; g.fillStyle = col; g.fillRect(0, 0, c.width, c.height);
  s = { c, w: base.w, h: base.h }; artCache.set(key, s); return s;
}
function stamp(s, x, y, k = 1, ky = k) { ctx.drawImage(s.c, x - s.w * k / 2, y - s.h * ky / 2, s.w * k, s.h * ky); }
function groundShadow(x, y, rx, a = 0.3) {
  const s = bake("shadow", 64, 32, () => { ctx.scale(1, 0.5); const g = ctx.createRadialGradient(0, 0, 6, 0, 0, 31); g.addColorStop(0, "rgba(12,20,48,1)"); g.addColorStop(0.65, "rgba(12,20,48,.8)"); g.addColorStop(1, "rgba(12,20,48,0)"); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 31, 0, TAU); ctx.fill(); });
  const o = ctx.globalAlpha; ctx.globalAlpha = o * a; stamp(s, x, y, rx / 29); ctx.globalAlpha = o;
}
function glowDot(x, y, r, col, a = 0.5) {
  const s = bake("glow" + col, 64, 64, () => { const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 32); g.addColorStop(0, alpha(col, 1)); g.addColorStop(0.4, alpha(col, 0.45)); g.addColorStop(1, alpha(col, 0)); ctx.fillStyle = g; ctx.fillRect(-32, -32, 64, 64); });
  const o = ctx.globalAlpha; ctx.globalAlpha = o * a; stamp(s, x, y, r / 32); ctx.globalAlpha = o;
}

/* ---------------------------------------------------------------------------
   21a. CREATURES — each paints itself in units of its radius (1 = r),
   t in [0,1) is the position in its loop, c its colour.
   --------------------------------------------------------------------------- */
const CRITTERS = {
  bat: { ext: [2.35, 1.7], period: 0.5, frames: 10, air: 0.55, draw(t, c) {
    const f = Math.sin(t * TAU), wing = "#4b3a86", b = -f * 0.12;
    ctx.translate(0, b);
    mirror(() => {
      const w = svg(`M.35 -.2 Q1 ${-0.75 - 0.75 * f} 2.05 ${-0.3 - 0.85 * f} Q1.72 ${-0.05 - 0.4 * f} 1.72 ${0.42 - 0.45 * f} Q1.4 ${0.1 - 0.25 * f} 1.12 ${0.6 - 0.2 * f} Q.85 .2 .4 .55 Z`);
      ink(w, wing, { sh: 0.12, hi: 0.07 });
      ctx.save(); ctx.clip(w);
      stroke(svg(`M.4 -.1 Q1.1 ${-0.4 - 0.5 * f} 1.72 ${0.42 - 0.45 * f} M.4 0 Q.9 ${-0.1 - 0.2 * f} 1.12 ${0.6 - 0.2 * f}`), "#7f68c9", 0.09); ctx.restore();
    });
    mirror(() => { ink(svg("M.18 -.55 Q.45 -1.3 .78 -1.25 Q.86 -.75 .62 -.3 Z"), c, { sh: 0.1 }); ctx.fillStyle = "#ff9ecb"; ctx.fill(svg("M.38 -.62 Q.52 -1 .68 -1.02 Q.72 -.72 .58 -.45 Z")); });
    const body = scallop(0, 0.05, 0.82, 0.78, 13, 0.16);
    ink(body, c, { sh: 0.22, hi: 0.1 });
    ctx.fillStyle = tintc(c, 0.35); ctx.fill(ell(0, 0.42, 0.42, 0.32));
    mirror(() => peep(0.31, -0.06, 0.25, { iris: "#2a1246", white: "#ffe65c", lid: 0.42, ang: -0.3, skin: c, look: [-0.1, 0.12] }));
    ink(svg("M-.26 .34 Q0 .5 .26 .34 Q.18 .62 0 .62 Q-.18 .62 -.26 .34 Z"), "#5a1637", { lw: 0.06 });
    ctx.fillStyle = "#fff"; ctx.fill(poly([[-0.17, 0.4], [-0.05, 0.43], [-0.12, 0.62]])); ctx.fill(poly([[0.17, 0.4], [0.05, 0.43], [0.12, 0.62]]));
  } },

  slime: { ext: [1.5, 1.45], period: 1.05, frames: 12, draw(t, c) {
    const k = Math.sin(t * TAU) * 0.065; ctx.translate(0, 0.82); ctx.scale(1 + k, 1 - k); ctx.translate(0, -0.82);
    const p = svg("M-1.04 .62 C-1.16 -.05 -.78 -.86 0 -.86 C.78 -.86 1.16 -.05 1.04 .62 Q1.02 .92 .78 .86 Q.6 .8 .46 .9 Q.22 1.02 0 .88 Q-.2 .8 -.4 .92 Q-.6 1 -.76 .86 Q-1.02 .92 -1.04 .62 Z");
    const g = ctx.createLinearGradient(0, -0.9, 0, 0.95); g.addColorStop(0, tintc(c, 0.42)); g.addColorStop(0.45, c); g.addColorStop(1, shade(c, 0.34));
    ink(p, c, { fill: g, sh: 0.16, hi: 0.08 });
    ctx.save(); ctx.clip(p); // things it swallowed
    ctx.globalAlpha = 0.42; ctx.fillStyle = "#f4f0d8"; ctx.save(); ctx.translate(0.52, 0.5); ctx.rotate(0.5 + k); ctx.fill(rrect(-0.24, -0.045, 0.48, 0.09, 0.04)); for (const q of [[-0.25, -0.06], [-0.25, 0.06], [0.25, -0.06], [0.25, 0.06]]) ctx.fill(ell(q[0], q[1], 0.075)); ctx.restore();
    ctx.fillStyle = "#1f5b36"; ctx.fill(svg("M-.72 .55 Q-.5 .3 -.36 .6 Q-.55 .74 -.72 .55 Z"));
    ctx.globalAlpha = 0.55; ctx.strokeStyle = "#e9ffd9"; ctx.lineWidth = 0.035;
    for (const [bx, by, br, ph] of [[-0.15, 0.7, 0.07, 0], [0.2, 0.35, 0.05, 0.4], [0.75, 0.1, 0.06, 0.7]]) ctx.stroke(ell(bx, by - ((t + ph) % 1) * 0.35, br));
    ctx.restore();
    mirror(s => peep(0.34, -0.14, 0.2, { iris: "#1d2b1a", white: "#f8ffe0", lid: 0.36, ang: s > 0 ? -0.28 : -0.28, skin: mixc(c, "#fffbe6", 0.1), look: [-0.05, 0.12] }));
    const m = svg("M-.42 .2 Q0 .34 .42 .2 Q.4 .56 0 .58 Q-.4 .56 -.42 .2 Z"); ink(m, "#26431f", { lw: 0.045 });
    ctx.save(); ctx.clip(m); ctx.fillStyle = "#ff8a9a"; ctx.fill(ell(0.05, 0.6, 0.26, 0.16)); ctx.fillStyle = "#fff"; ctx.fill(poly([[-0.3, 0.2], [-0.16, 0.24], [-0.22, 0.38]])); ctx.fill(poly([[0.3, 0.2], [0.16, 0.24], [0.22, 0.38]])); ctx.restore();
    ink(scallop(0.06, -0.86, 0.4, 0.15, 7, 0.3), "#3f8f4d", { sh: 0.05 }); // moss cap with a stowaway toadstool
    ink(rrect(0.1, -1.12, 0.13, 0.22, 0.05), "#f3e6cf", { lw: 0.045 }); ink(svg("M-.06 -1.08 Q.16 -1.46 .4 -1.08 Q.16 -1 -.06 -1.08 Z"), "#ff6b5e", { lw: 0.05 });
    gloss(-0.48, -0.42, 0.24, 0.12, -0.75, 0.75); gloss(-0.76, -0.1, 0.06, 0.09, 0, 0.6);
  } },

  slimelet: { ext: [1.5, 1.6], period: 0.72, frames: 10, draw(t, c, type) {
    const small = type === "shardling", hop = Math.max(0, Math.sin(t * TAU)), k = (hop - 0.4) * 0.12;
    ctx.translate(0, 0.85 - hop * 0.22); ctx.scale(1 - k, 1 + k); ctx.translate(0, -0.85);
    const lean = Math.sin(t * TAU + 1) * 0.12;
    const p = svg(`M${lean} -1.18 C.2 -.72 1.02 -.45 1 .28 C.99 .78 .55 .88 0 .88 C-.55 .88 -.99 .78 -1 .28 C-1.02 -.45 -.24 -.7 ${lean} -1.18 Z`);
    const g = ctx.createRadialGradient(-0.3 * LX, -0.3, 0.1, 0, 0.1, 1.2); g.addColorStop(0, tintc(c, 0.5)); g.addColorStop(0.55, c); g.addColorStop(1, shade(c, 0.38));
    ink(p, c, { fill: g, sh: 0.15, hi: 0.08, lw: small ? INK * 0.85 : INK });
    if (!small) mirror(s => { // the two shardlings waiting inside
      ctx.globalAlpha = 0.5; ctx.fillStyle = "#eafff0"; ctx.fill(svg("M.42 .28 Q.66 .44 .6 .62 Q.42 .8 .24 .62 Q.2 .44 .42 .28 Z")); ctx.fillStyle = "#1c6a49"; ctx.fill(ell(0.36, 0.56, 0.04)); ctx.fill(ell(0.5, 0.56, 0.04)); ctx.globalAlpha = 1;
    });
    const ey = small ? 0.12 : -0.08;
    mirror(() => peep(0.33, ey, small ? 0.27 : 0.23, { iris: "#12402f", lid: 0.3, ang: -0.25, skin: tintc(c, 0.15), look: [-0.05, 0.1] }));
    stroke(svg(small ? "M-.14 .5 Q0 .6 .14 .5" : "M-.24 .24 Q0 .4 .24 .24"), "#12402f", 0.09);
    gloss(-0.44, -0.4, 0.17, 0.09, -0.8, 0.8);
  } },

  mushroom: { ext: [1.65, 1.6], period: 1.3, frames: 12, draw(t, c) {
    const s = Math.sin(t * TAU), k = s * 0.04;
    mirror(q => ink(ell(0.3, 0.92, 0.26, 0.15), "#c9a77d", { sh: 0.06 }));
    ctx.translate(0, 0.9); ctx.scale(1 + k, 1 - k); ctx.rotate(s * 0.05); ctx.translate(0, -0.9);
    const stem = svg("M-.42 -.1 Q-.38 .3 -.56 .72 Q-.5 .95 0 .95 Q.5 .95 .56 .72 Q.38 .3 .42 -.1 Z");
    ink(stem, "#f6e7c8", { sh: 0.16 });
    mirror(q => ink(svg("M.44 .32 Q.74 .3 .78 .56 Q.7 .7 .56 .58 Z"), "#f6e7c8", { sh: 0.06 }));
    ink(svg("M-.98 -.1 Q0 .38 .98 -.1 Q0 -.4 -.98 -.1 Z"), "#ffd7b8", { lw: 0.08 });
    ctx.strokeStyle = "#c98a72"; ctx.lineWidth = 0.045; for (let i = -4; i <= 4; i++) { ctx.beginPath(); ctx.moveTo(i * 0.09, -0.14); ctx.lineTo(i * 0.19, 0.1 - Math.abs(i) * 0.03); ctx.stroke(); }
    const cap = svg("M-1.14 -.08 C-1.2 -.72 -.6 -1.22 0 -1.22 C.6 -1.22 1.2 -.72 1.14 -.08 Q.6 .1 0 .02 Q-.6 .1 -1.14 -.08 Z");
    ink(cap, c, { sh: 0.2, hi: 0.1 });
    ctx.save(); ctx.clip(cap); ctx.fillStyle = "#fff6e4"; for (const d of [[-0.55, -0.55, 0.2, 0.16], [0.12, -0.86, 0.22, 0.15], [0.66, -0.42, 0.17, 0.16], [0.02, -0.3, 0.15, 0.11], [-0.98, -0.18, 0.12, 0.12]]) ctx.fill(ell(...d)); ctx.restore();
    gloss(-0.42, -0.95, 0.2, 0.07, -0.45, 0.6);
    mirror(() => peep(0.2, 0.42, 0.14, { iris: "#3a1733", lid: 0.42, ang: -0.35, skin: "#f6e7c8", look: [-0.05, 0.1] }));
    ink(ell(0, 0.7, 0.09 + 0.03 * s, 0.1), "#6b2447", { lw: 0.05 });
  } },

  knight: { ext: [1.7, 1.75], period: 0.9, frames: 10, draw(t, c) {
    const st = Math.sin(t * TAU), b = Math.abs(st) * 0.07;
    mirror(s => ink(rrect(0.1, 0.62 - Math.max(0, st * s) * 0.16, 0.44, 0.36, 0.12), "#59647c", { sh: 0.08 }));
    ctx.translate(0, -b);
    ink(svg("M-.5 -.1 Q-1.05 .4 -.86 .92 L-.56 .72 L-.3 .92 L0 .74 L.3 .92 L.56 .72 L.86 .92 Q1.05 .4 .5 -.1 Z"), "#a63d4f", { sh: 0.14 }); // torn cape
    ink(svg("M-.62 -.02 Q-.7 .55 -.42 .8 Q0 .94 .42 .8 Q.7 .55 .62 -.02 Z"), c, { sh: 0.18, hi: 0.07 });
    ink(rrect(-0.56, 0.44, 1.12, 0.16, 0.05), "#6b4a34", { lw: 0.05 }); ink(rrect(-0.12, 0.41, 0.24, 0.22, 0.05), "#ffc53d", { lw: 0.05 });
    mirror(() => ink(ell(0.68, 0.1, 0.27, 0.24), c, { sh: 0.09, hi: 0.05 }));
    ink(svg(`M-.05 -1.06 C.1 -1.72 ${-0.7 - st * 0.12} -1.76 ${-0.98 - st * 0.1} -1.18 C-.8 -1.3 -.52 -1.28 -.3 -.9 Z`), "#ff5d6c", { sh: 0.1 }); // plume
    const helm = svg("M-.66 -.3 C-.7 -.95 -.34 -1.16 0 -1.16 C.34 -1.16 .7 -.95 .66 -.3 Q.6 .06 .3 .1 L0 .2 L-.3 .1 Q-.6 .06 -.66 -.3 Z");
    ink(helm, tintc(c, 0.12), { sh: 0.18, hi: 0.09 });
    ink(svg("M-.5 -.52 Q0 -.4 .5 -.52 L.44 -.2 Q0 -.06 -.44 -.2 Z"), "#141329", { lw: 0.05 });
    mirror(() => { ctx.fillStyle = "rgba(255,80,90,.35)"; ctx.fill(ell(0.2, -0.32, 0.17, 0.12)); ctx.fillStyle = "#ffdd6b"; ctx.fill(ell(0.2, -0.32, 0.1, 0.065, -0.2)); });
    stroke(svg("M0 -1.12 L0 -.5"), shade(c, 0.4), 0.07);
    ctx.fillStyle = shade(c, 0.6); for (const x of [-0.16, 0, 0.16]) ctx.fill(ell(x, 0, 0.035));
    stroke(svg("M.3 -.92 L.44 -.72 L.36 -.6"), shade(c, 0.45), 0.05); gloss(-0.36, -0.82, 0.09, 0.17, 0.5, 0.7);
  } },

  spider: { ext: [2, 1.6], period: 0.4, frames: 8, draw(t, c) {
    for (const back of [1, 0]) mirror(s => { for (let i = back; i < 4; i += 2) {
      const w = Math.sin(t * TAU + i * 1.9 + (s > 0 ? 0 : 2)) * 0.16, y0 = -0.1 + i * 0.13, kx = 1.02 + (i % 3) * 0.16, ky = -0.75 + i * 0.32 - Math.max(0, w), fx = 1.5 - Math.abs(i - 1.5) * 0.16 + w, fy = 0.12 + i * 0.27;
      limb([[0.3, y0], [kx, ky], [fx, fy]], 0.13, i % 2 ? "#54407e" : "#6a529b");
    } });
    ctx.translate(0, Math.sin(t * TAU * 2) * 0.04);
    ink(ell(0, -0.38, 0.86, 0.78), c, { sh: 0.22, hi: 0.1 });
    ctx.fillStyle = "#ff5fa2"; ctx.fill(svg("M-.26 -.92 L.26 -.92 L.06 -.62 L.26 -.32 L-.26 -.32 L-.06 -.62 Z")); gloss(-0.44, -0.74, 0.2, 0.11, -0.6, 0.55);
    ink(ell(0, 0.3, 0.6, 0.5), shade(c, 0.16), { sh: 0.14, hi: 0.06 });
    mirror(() => { ink(svg("M.1 .62 Q.36 .66 .28 .98 Q.12 .9 .1 .62 Z"), "#f7e3ff", { lw: 0.07 }); });
    mirror(() => { peep(0.23, 0.26, 0.19, { iris: "#4a0b2c", white: "#ff6a7d", look: [-0.05, 0.1] }); ctx.fillStyle = "#ff6a7d"; ctx.fill(ell(0.45, 0.06, 0.075)); ctx.fill(ell(0.13, -0.03, 0.06)); });
  } },

  toad: { ext: [1.65, 1.5], period: 1.1, frames: 12, draw(t, c) {
    const s = Math.sin(t * TAU), k = 1 + s * 0.06;
    mirror(() => { ink(svg("M.62 .5 Q1.22 .3 1.18 .78 Q1.24 .95 .9 .94 L.5 .94 Z"), shade(c, 0.14), { sh: 0.08 }); });
    ink(svg("M-.98 .3 C-1.1 -.3 -.6 -.56 0 -.56 C.6 -.56 1.1 -.3 .98 .3 C.95 .78 .5 .95 0 .95 C-.5 .95 -.95 .78 -.98 .3 Z"), c, { sh: 0.18, hi: 0.08 });
    ctx.fillStyle = "rgba(255,170,40,.32)"; ctx.fill(ell(0, 0.55, 0.78 * k, 0.5 * k)); // the charge in its throat
    ink(ell(0, 0.56, 0.6 * k, 0.4 * k), "#ffb43d", { sh: 0.12, hi: 0.07, line: shade(c, 0.7), lw: 0.06 });
    ctx.fillStyle = "#fff1a8"; ctx.fill(ell(-0.12 * LX, 0.46, 0.22 * k, 0.13 * k));
    for (const [x, y, q] of [[-0.68, -0.08, 0.12], [0.72, 0, 0.1], [0.02, -0.4, 0.11], [-0.32, -0.34, 0.07], [0.84, 0.28, 0.07]]) { ink(ell(x, y, q), "#ffcf4a", { lw: 0.045, line: shade(c, 0.6) }); }
    mirror(() => { ink(ell(0.46, -0.56, 0.33, 0.32), c, { sh: 0.09, hi: 0.05 }); peep(0.46, -0.58, 0.21, { iris: "#241a12", white: "#ffe98a", lid: 0.34, ang: -0.16, skin: c, look: [-0.04, 0.12] }); });
    stroke(svg("M-.6 .08 Q-.3 .22 0 .14 Q.3 .22 .6 .08"), shade(c, 0.75), 0.08);
    ctx.fillStyle = shade(c, 0.7); ctx.fill(ell(-0.1, -0.12, 0.035)); ctx.fill(ell(0.1, -0.12, 0.035));
  } },
};
function critterFrame(sprite, type, color, idx, dir, k) {
  const d = CRITTERS[sprite], r = ENEMY_TYPES[type].radius;
  return bake(`c:${type}:${idx}:${dir}`, d.ext[0] * 2 * r + 6, d.ext[1] * 2 * r + 6, () => { ctx.scale(r * dir, r); LX = dir; INK = 1.5 / r; d.draw(idx / d.frames, color, type); }, k);
}

/* ---------------------------------------------------------------------------
   21b. BOSSES — painted live, same units. t = seconds, w = 0..1 wind-up
   before an attack (they swell and light up: a warning, not just decoration).
   --------------------------------------------------------------------------- */
const BOSS_ART = {
  warden(t, w, c) { // armoured king crab, coral crown
    const b = Math.sin(t * 2.2) * 0.03;
    mirror(s => { for (let i = 0; i < 3; i++) { const q = Math.sin(t * 5 + i * 2 + (s > 0 ? 0 : 1.6)) * 0.08; limb([[0.6, 0.25 + i * 0.12], [1.2 + i * 0.02, -0.05 + i * 0.24 - q], [1.28 - i * 0.14, 0.66 + i * 0.14]], 0.13, "#2c63b8"); } });
    ctx.translate(0, b);
    mirror(s => { // claws
      const up = Math.sin(t * 1.7 + (s > 0 ? 0 : 1)) * 0.07 + w * 0.32, open = 0.18 + 0.12 * Math.sin(t * 3 + s) + w * 0.35;
      limb([[0.72, 0.1], [1.25, 0.2], [1.3, -0.3 - up]], 0.22, c);
      ctx.save(); ctx.translate(1.3, -0.5 - up); ctx.rotate(-0.25);
      ctx.save(); ctx.rotate(open); ink(svg("M-.02 .1 Q.5 .1 .46 -.52 Q.3 -.2 .02 -.16 Z"), "#5fa8ff", { sh: 0.07 }); ctx.restore();
      ink(svg("M.24 .16 Q-.4 .34 -.44 -.2 Q-.42 -.66 .1 -.78 Q-.12 -.4 .1 -.2 Q.3 -.04 .24 .16 Z"), c, { sh: 0.12, hi: 0.06 });
      ctx.fillStyle = "#eaf6ff"; for (const q of [[-0.02, -0.46], [0, -0.32], [0.08, -0.2]]) ctx.fill(ell(q[0], q[1], 0.045));
      ctx.restore();
    });
    ink(svg("M-.34 -.62 Q-.42 -1.02 -.6 -1.12 M0 0"), c, { line: null });
    for (const [x, h, l] of [[-0.42, 0.42, -0.2], [0, 0.6, 0.04], [0.42, 0.42, 0.22]]) { limb([[x, -0.55], [x + l * 0.5, -0.62 - h * 0.5], [x + l, -0.66 - h]], 0.12, "#ff6f7f"); limb([[x + l * 0.4, -0.66 - h * 0.4], [x + l + 0.14, -0.7 - h * 0.62]], 0.08, "#ff6f7f"); limb([[x + l * 0.3, -0.62 - h * 0.3], [x + l - 0.17, -0.66 - h * 0.5]], 0.08, "#ff6f7f"); }
    const shell = svg("M-1.02 .02 L-1.14 -.14 L-.93 -.2 L-.98 -.42 L-.74 -.42 Q-.4 -.76 0 -.76 Q.4 -.76 .74 -.42 L.98 -.42 L.93 -.2 L1.14 -.14 L1.02 .02 Q1.02 .66 .52 .8 Q0 .9 -.52 .8 Q-1.02 .66 -1.02 .02 Z");
    const g = ctx.createLinearGradient(0, -0.8, 0, 0.9); g.addColorStop(0, "#63aefc"); g.addColorStop(0.5, c); g.addColorStop(1, "#1d4187"); ink(shell, c, { fill: g, sh: 0.13, hi: 0.06 });
    ctx.save(); ctx.clip(shell); ctx.fillStyle = "#cfe9ff"; ctx.fill(svg("M-1.2 .46 Q0 .16 1.2 .46 L1.2 1 L-1.2 1 Z")); ctx.fillStyle = "rgba(30,60,130,.35)"; ctx.fill(svg("M-1.2 .74 Q0 .48 1.2 .74 L1.2 1 L-1.2 1 Z")); ctx.restore();
    ctx.globalAlpha = 0.55 + 0.45 * Math.max(w, 0.5 + 0.5 * Math.sin(t * 3)); stroke(svg("M-.28 -.34 Q0 -.62 .28 -.34 Q0 -.06 -.28 -.34 M0 -.42 L0 -.26 M-.5 -.22 Q-.56 -.36 -.46 -.46 M.5 -.22 Q.56 -.36 .46 -.46"), "#a6fff4", 0.055); ctx.globalAlpha = 1; // guardian rune
    for (const [x, y, q] of [[-0.72, 0.08, 0.1], [-0.56, 0.2, 0.07], [0.76, 0.02, 0.09]]) { ink(ell(x, y, q), "#e9dcc0", { lw: 0.02 }); ctx.fillStyle = "#6d5b4a"; ctx.fill(ell(x, y, q * 0.4)); }
    mirror(() => { limb([[0.24, 0.02], [0.3, -0.12]], 0.1, c); peep(0.31, 0.02, 0.19, { iris: "#0d2a5c", white: "#fff3b0", lid: 0.4, ang: -0.3, skin: "#3f86e0", look: [-0.05, 0.1], glow: w > 0.1 ? "#fff3b0" : 0 }); });
    ink(svg("M-.3 .44 Q0 .36 .3 .44 Q.2 .66 0 .66 Q-.2 .66 -.3 .44 Z"), "#16244f", { lw: 0.02 }); ctx.fillStyle = "#fff"; for (let i = -2; i <= 2; i++) ctx.fill(poly([[i * 0.1 - 0.045, 0.41], [i * 0.1 + 0.045, 0.41], [i * 0.1, 0.52]]));
    gloss(-0.5, -0.45, 0.2, 0.07, -0.55, 0.6);
  },

  golem(t, w, c) { // stepped bismuth crystals, oil-slick colours
    const hue = ["#ffcf5c", "#ff7fb0", "#a06bff", "#4fa8ff", "#49e0c0"];
    const hop = (x, y, s, rot, ph, n = 5) => { ctx.save(); ctx.translate(x, y); ctx.rotate(rot); for (let i = 0; i < n; i++) { const q = s * (1 - i / n * 0.94), col = hue[(i + ph) % 5]; ctx.translate(i ? s * 0.025 * LX : 0, i ? s * 0.03 : 0); if (!i) ink(rrect(-q, -q, q * 2, q * 2, s * 0.1), col, { sh: s * 0.16, hi: s * 0.07, line: "#1d1440" }); else { ctx.fillStyle = shade(col, 0.45); ctx.fill(rrect(-q, -q, q * 2, q * 2, s * 0.06)); ctx.fillStyle = col; ctx.fill(rrect(-q + s * 0.035 * LX, -q + s * 0.04, q * 2 - s * 0.03, q * 2 - s * 0.03, s * 0.05)); } } ctx.restore(); };
    const b = Math.sin(t * 1.6) * 0.04, ph = Math.floor(t * 1.5) % 5;
    mirror(s => hop(0.42, 0.82, 0.26, 0.06, 3, 3));
    ctx.translate(0, b);
    mirror(s => { hop(0.86, -0.36, 0.34, 0.3, 2, 4); hop(1.24, 0.2 + Math.sin(t * 2 + s) * 0.06 - w * 0.35, 0.3 + w * 0.05, -0.2 + w * 0.4, 0, 4); });
    hop(0, 0.18, 0.66, 0.02, ph, 6);
    hop(-0.6, 0.42, 0.24, 0.5, 4, 3); hop(0.62, 0.5, 0.2, -0.35, 1, 3);
    for (const [x, y, a, l, i] of [[-0.42, -0.98, -0.4, 0.34, 1], [0, -1.12, 0, 0.42, 3], [0.42, -0.98, 0.4, 0.34, 4]]) { ctx.save(); ctx.translate(x, y); ctx.rotate(a); ink(poly([[-0.13, 0.25], [-0.13, -l * 0.5], [0, -l], [0.13, -l * 0.5], [0.13, 0.25]]), hue[i], { sh: 0.07, hi: 0.03, line: "#1d1440" }); ctx.restore(); }
    ink(rrect(-0.52, -0.98, 1.04, 0.72, 0.12), c, { sh: 0.14, hi: 0.06, line: "#1d1440" });
    ctx.strokeStyle = "#c9b8ff"; ctx.lineWidth = 0.035; ctx.stroke(rrect(-0.43, -0.9, 0.86, 0.55, 0.08));
    ink(rrect(-0.4, -0.76, 0.8, 0.26, 0.06), "#1a1238", { lw: 0.02 });
    mirror(() => { const e = 0.7 + 0.3 * Math.sin(t * 4) + w; ctx.fillStyle = alpha("#7ffcff", 0.3 * Math.min(1.6, e)); ctx.fill(ell(0.2, -0.63, 0.2 + w * 0.08, 0.15)); ctx.fillStyle = "#c8ffff"; ctx.fill(poly([[0.08, -0.6], [0.32, -0.7], [0.32, -0.56], [0.1, -0.54]])); });
    ctx.fillStyle = "#1a1238"; for (let i = -2; i <= 2; i++) ctx.fill(rrect(i * 0.12 - 0.04, -0.4, 0.08, 0.08, 0.015));
  },

  void(t, w, c) { // a hungry rift: tentacles, too many eyes, a galaxy for a throat
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + Math.sin(t * 0.5) * 0.15, q = Math.sin(t * 2.4 + i * 1.7), L = 1.42 + 0.1 * q; limb([[Math.cos(a) * 0.6, Math.sin(a) * 0.6], [Math.cos(a + 0.25 * q) * 1.1, Math.sin(a + 0.25 * q) * 1.05], [Math.cos(a - 0.3 * q) * L, Math.sin(a - 0.3 * q) * L * 0.94]], 0.17, i % 2 ? "#6a3fc0" : "#8a4fe0"); ctx.fillStyle = "#ff6fd0"; ctx.fill(ell(Math.cos(a - 0.3 * q) * L, Math.sin(a - 0.3 * q) * L * 0.94, 0.07)); }
    const pts = []; for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, rr = 1 + Math.sin(a * 3 + t * 1.8) * 0.045 + Math.sin(a * 5 - t * 2.6) * 0.035; pts.push([Math.cos(a) * rr * 1.05, Math.sin(a) * rr]); }
    const g = ctx.createRadialGradient(-0.3 * LX, -0.4, 0.1, 0, 0, 1.15); g.addColorStop(0, "#8558dc"); g.addColorStop(0.55, c); g.addColorStop(1, "#26124f"); ink(smooth(pts), c, { fill: g, sh: 0.14, hi: 0.06 });
    const mw = 0.66 + w * 0.1, mh = 0.42 + 0.05 * Math.sin(t * 2) + w * 0.14, my = 0.3, m = ell(0, my, mw, mh);
    const v = ctx.createRadialGradient(0, my, 0, 0, my, mw); v.addColorStop(0, "#fff0b8"); v.addColorStop(0.16, "#ff7bc4"); v.addColorStop(0.45, "#4a1f9c"); v.addColorStop(1, "#0b0524"); ink(m, "#0b0524", { fill: v, line: "#ff9ad8", lw: 0.05 });
    ctx.save(); ctx.clip(m); ctx.translate(0, my); ctx.scale(1, mh / mw); ctx.rotate(t * 1.4);
    ctx.lineWidth = 0.05; for (let arm = 0; arm < 3; arm++) { ctx.beginPath(); for (let i = 0; i < 16; i++) { const a = arm * TAU / 3 + i * 0.27, rr = 0.06 + i * 0.045; ctx[i ? "lineTo" : "moveTo"](Math.cos(a) * rr, Math.sin(a) * rr); } ctx.strokeStyle = "rgba(255,200,240,.55)"; ctx.stroke(); }
    ctx.fillStyle = "#fff"; for (let i = 0; i < 9; i++) { const a = i * 2.4; ctx.fill(ell(Math.cos(a) * (0.2 + (i % 4) * 0.12), Math.sin(a) * (0.2 + (i % 4) * 0.12), 0.018)); } ctx.restore();
    for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, x = Math.cos(a) * mw, y = my + Math.sin(a) * mh, l = 0.62 - (i % 2) * 0.1; ink(poly([[x + Math.sin(a) * 0.085, y - Math.cos(a) * 0.085], [x - Math.sin(a) * 0.085, y + Math.cos(a) * 0.085], [x * l, my + (y - my) * l]]), "#fff4dc", { lw: 0.025, line: "#2b1550" }); }
    const blink = i => Math.sin(t * 1.3 + i * 2.1) > 0.96 ? 1.2 : 0.18;
    [[0, -0.44, 0.24], [-0.46, -0.36, 0.16], [0.46, -0.36, 0.16], [-0.24, -0.76, 0.12], [0.26, -0.76, 0.12]].forEach((q, i) => peep(q[0], q[1], q[2], { iris: "#c2185b", pupil: "#1c0630", white: "#fff2b8", look: [0.18, 0.2], lid: blink(i), skin: "#6a41c4" }));
  },

  moth(t, w, c) { // prism wings, fur collar
    const f = 0.86 + 0.16 * Math.sin(t * 6), up = Math.sin(t * 6) * 0.06; ctx.translate(0, up);
    mirror(s => { ctx.save(); ctx.scale(f, 1);
      const lo = svg("M.1 .15 C.6 .05 1.3 .3 1.25 .85 Q1.1 1.1 .92 .98 Q.84 1.32 .62 1.14 C.4 1 .2 .6 .1 .15 Z"), hi = svg("M.1 .12 C.3 -.7 1.1 -1.35 1.72 -1.08 Q1.82 -.8 1.68 -.6 Q1.82 -.42 1.64 -.2 Q1.68 .02 1.44 .16 C1 .42 .5 .4 .1 .12 Z");
      let g = ctx.createLinearGradient(0.2, 0.1, 1.1, 1.1); g.addColorStop(0, "#6b3df0"); g.addColorStop(0.5, "#38c6ff"); g.addColorStop(1, "#7dffc0"); ink(lo, "#5a50e0", { fill: g, sh: 0.07 });
      ctx.fillStyle = "rgba(255,255,255,.85)"; ctx.fill(ell(0.86, 0.68, 0.17)); ctx.fillStyle = "#ff4fa0"; ctx.fill(ell(0.86, 0.68, 0.11)); ctx.fillStyle = "#23104a"; ctx.fill(ell(0.86, 0.68, 0.055));
      g = ctx.createLinearGradient(0.1, 0.2, 1.7, -1); g.addColorStop(0, "#7a2fd8"); g.addColorStop(0.35, c); g.addColorStop(0.65, "#ff9a5c"); g.addColorStop(1, "#ffe46b"); ink(hi, c, { fill: g, sh: 0.09, hi: 0.04 });
      ctx.save(); ctx.clip(hi); stroke(svg("M.1 .1 L1.7 -.9 M.1 .1 L1.72 -.45 M.1 .1 L1.55 .05 M.1 .1 L1.2 -1.2"), "rgba(60,15,90,.5)", 0.04); stroke(svg("M1.74 -1.2 Q1.5 -.4 1.5 .3"), "rgba(255,255,255,.55)", 0.07); ctx.restore();
      ink(ell(1.12, -0.5, 0.25), "#fff7d6", { lw: 0.03 }); ctx.fillStyle = "#31c4ff"; ctx.fill(ell(1.12, -0.5, 0.18)); ctx.fillStyle = "#2a0f4c"; ctx.fill(ell(1.12, -0.5, 0.1)); ctx.fillStyle = "#fff"; ctx.fill(ell(1.07, -0.56, 0.045));
      ctx.restore(); });
    const ab = svg("M-.26 .2 Q-.36 .8 0 1.16 Q.36 .8 .26 .2 Z"); ink(ab, "#5a2a86", { sh: 0.09 }); ctx.save(); ctx.clip(ab); ctx.fillStyle = "#ffc86b"; for (let i = 0; i < 4; i++) ctx.fill(rrect(-0.5, 0.42 + i * 0.19, 1, 0.075, 0.03)); ctx.restore();
    mirror(() => { limb([[0.1, -0.5], [0.24, -0.98], [0.56, -1.14 + up]], 0.045, "#ffd9a0"); for (let i = 0; i < 5; i++) { const q = i / 5; stroke(svg(`M${0.18 + q * 0.34} ${-0.82 - q * 0.3} l.12 -.1 M${0.18 + q * 0.34} ${-0.82 - q * 0.3} l.11 .08`), "#ffd9a0", 0.035); } });
    ink(scallop(0, 0.02, 0.43, 0.34, 11, 0.32, t * 0), "#fff0e4", { sh: 0.1, dark: "rgba(190,130,200,.55)" });
    ink(scallop(0, -0.36, 0.34, 0.3, 11, 0.16), "#7b43b0", { sh: 0.09, hi: 0.04 });
    mirror(() => { ink(ell(0.19, -0.35, 0.15, 0.18, 0.25), "#1c0b36", { lw: 0.025 }); ctx.fillStyle = w > 0.1 ? "#ffe46b" : "#ff6fd0"; ctx.globalAlpha = 0.75; ctx.fill(ell(0.2, -0.29, 0.09, 0.08)); ctx.globalAlpha = 1; ctx.fillStyle = "#fff"; ctx.fill(ell(0.15, -0.43, 0.045)); });
  },

  shell(t, w, c) { // volcano tortoise
    const st = Math.sin(t * 2.4), glow = 0.65 + 0.35 * Math.sin(t * 3) + w;
    ink(svg("M-.92 .45 L-1.42 .62 L-.86 .72 Z"), "#8a5a4a", { sh: 0.05 });
    for (const [x, s] of [[-0.72, 1], [0.5, -1]]) ink(rrect(x - 0.2, 0.45 - Math.max(0, st * s) * 0.08, 0.44, 0.52, 0.16), "#8a5a4a", { sh: 0.1 });
    ctx.save(); ctx.translate(1.02, 0.18 + st * 0.03); // head
    ink(svg("M-.5 .28 Q-.3 -.2 .02 -.34 C.36 -.44 .62 -.2 .6 .04 Q.64 .2 .46 .26 Q.2 .42 -.4 .44 Z"), "#a56e56", { sh: 0.1, hi: 0.05 });
    stroke(svg(w > 0.1 ? "M.6 .1 Q.34 .2 .2 .12" : "M.6 .12 Q.36 .16 .22 .08"), "#3a1a1c", 0.045);
    ink(svg("M.0 -.32 L.06 -.54 L.2 -.36 Z"), "#ffd9a0", { lw: 0.03 });
    peep(0.24, -0.1, 0.12, { iris: "#7a1200", white: "#ffe06b", lid: 0.42, ang: 0.3, skin: "#a56e56", look: [0.3, 0.1], glow: "#ff8a2a" }); ctx.restore();
    const dome = svg("M-1.08 .5 C-1.1 -.3 -.62 -.74 -.36 -.86 L-.24 -1.04 L.16 -1.04 L.3 -.86 C.66 -.7 1 -.25 .96 .5 Q0 .82 -1.08 .5 Z");
    const g = ctx.createLinearGradient(0, -1, 0, 0.7); g.addColorStop(0, "#7a4a48"); g.addColorStop(0.5, "#54333f"); g.addColorStop(1, "#341f33"); ink(dome, "#54333f", { fill: g, sh: 0.12, hi: 0.06 });
    ctx.save(); ctx.clip(dome);
    const cr = svg("M-.05 -1 L-.12 -.62 L-.46 -.4 L-.4 -.02 L-.78 .2 L-.86 .6 M-.12 -.62 L.28 -.46 L.36 -.08 L.76 .08 L.86 .5 M.36 -.08 L.06 .2 L-.4 -.02 M.06 .2 L.1 .7 M-.46 -.4 L-.84 -.3 M.28 -.46 L.66 -.44");
    stroke(cr, alpha("#ff5a1f", 0.45 * Math.min(1.5, glow)), 0.17); stroke(cr, "#ff8a2a", 0.085); stroke(cr, "#ffe57a", 0.035); ctx.restore();
    ink(svg("M-1.16 .46 Q0 .84 1.06 .46 Q1.08 .62 .94 .68 Q0 .98 -1.04 .68 Q-1.18 .62 -1.16 .46 Z"), "#a5644a", { sh: 0.05 });
    ink(ell(-0.04, -1.03, 0.26, 0.09), "#ffb13d", { lw: 0.045, line: "#3a1a1c" }); ctx.fillStyle = "#fff0a0"; ctx.fill(ell(-0.04, -1.03, 0.15, 0.045));
    ink(svg(`M-.2 -1.02 Q-.18 ${-0.72 + st * 0.03} -.13 -.7 Q-.06 -.72 -.05 -.86 Q0 ${-0.6 - st * 0.03} .06 -.62 Q.13 -.66 .13 -1 Z`), "#ff9a2e", { lw: 0.03, line: "#a8330f", hi: 0.03 });
    for (let i = 0; i < 4; i++) { const q = (t * 0.5 + i / 4) % 1; ctx.globalAlpha = (1 - q) * 0.55; ctx.fillStyle = i % 2 ? "#5b4a5e" : "#7a6678"; ctx.fill(ell(-0.04 + Math.sin(i * 2 + q * 3) * 0.16, -1.1 - q * 0.6, 0.08 + q * 0.16)); ctx.globalAlpha = 1 - q; ctx.fillStyle = "#ffcf5a"; ctx.fill(ell(-0.04 + Math.sin(i * 5) * 0.4 * q, -1.05 - q * (0.5 + w * 0.5), 0.03)); } ctx.globalAlpha = 1;
  },

  queen(t, w, c) { // mother of the bog
    const k = Math.sin(t * 3) * 0.035 + w * 0.06; ctx.translate(0, 0.9); ctx.scale(1 + k, 1 - k); ctx.translate(0, -0.9);
    ctx.fillStyle = alpha("#3d5a1e", 0.55); ctx.fill(ell(0, 0.88, 1.4, 0.22));
    const p = svg("M-1.22 .72 C-1.2 .3 -1.02 .2 -.96 -.12 C-.86 -.62 -.5 -.82 0 -.82 C.5 -.82 .86 -.62 .96 -.12 C1.02 .2 1.2 .3 1.22 .72 Q1.2 1.02 .94 .92 Q.76 .84 .62 .96 Q.38 1.1 .2 .94 Q0 .84 -.2 .96 Q-.42 1.1 -.62 .94 Q-.8 .84 -.96 .94 Q-1.22 1.02 -1.22 .72 Z");
    const g = ctx.createLinearGradient(0, -0.85, 0, 1); g.addColorStop(0, "#d4ec6a"); g.addColorStop(0.45, c); g.addColorStop(1, "#3f5c22"); ink(p, c, { fill: g, sh: 0.13, hi: 0.06 });
    ctx.save(); ctx.clip(p);
    ctx.globalAlpha = 0.5; for (const [x, y, s, r] of [[-0.72, 0.5, 0.15, -0.3], [0.78, 0.56, 0.13, 0.4]]) { ctx.save(); ctx.translate(x, y + Math.sin(t + x) * 0.03); ctx.rotate(r); ctx.fillStyle = "#f7f3dc"; ctx.fill(ell(0, 0, s)); ctx.fill(rrect(-s * 0.55, s * 0.4, s * 1.1, s * 0.75, 0.03)); ctx.fillStyle = "#4a5a22"; ctx.fill(ell(-s * 0.4, 0.02, s * 0.28)); ctx.fill(ell(s * 0.4, 0.02, s * 0.28)); ctx.restore(); }
    ctx.strokeStyle = "#f0ffc0"; ctx.lineWidth = 0.025; for (let i = 0; i < 7; i++) { const q = (t * 0.25 + i * 0.37) % 1; ctx.globalAlpha = 0.6 * (1 - q); ctx.stroke(ell(-0.8 + i * 0.27, 0.8 - q * 1.2, 0.04 + (i % 3) * 0.02)); } ctx.restore(); ctx.globalAlpha = 1;
    for (const [x, y, q] of [[-0.62, -0.18, 0.09], [0.7, 0.02, 0.07], [0.55, -0.42, 0.06]]) { ctx.fillStyle = alpha("#6d3f7a", 0.55); ctx.fill(ell(x, y, q, q * 0.8)); }
    mirror(s => { peep(0.34, -0.14, 0.2, { iris: "#7a1f6e", pupil: "#1d0a22", white: "#fffbe0", lid: 0.5, ang: -0.18, skin: "#8f5aa8", look: [-0.04, 0.16] }); stroke(svg("M.5 -.26 L.64 -.38 M.54 -.18 L.7 -.24 M.42 -.32 L.5 -.46"), "#241433", 0.04); });
    const mo = 0.1 + w * 0.12 + Math.sin(t * 2) * 0.015, m = svg(`M-.34 .26 Q-.14 .14 0 .22 Q.14 .14 .34 .26 Q.2 ${0.36 + mo * 1.8} 0 ${0.36 + mo * 1.8} Q-.2 ${0.36 + mo * 1.8} -.34 .26 Z`);
    ink(m, "#4a1236", { line: "#c23a78", lw: 0.05 }); ctx.save(); ctx.clip(m); ctx.fillStyle = "#fff"; ctx.fill(poly([[-0.2, 0.2], [-0.08, 0.2], [-0.14, 0.36]])); ctx.fill(poly([[0.2, 0.2], [0.08, 0.2], [0.14, 0.36]])); ctx.restore();
    ctx.save(); ctx.translate(0, -0.78); ctx.rotate(Math.sin(t * 1.5) * 0.04);
    ink(svg("M-.46 .12 L-.54 -.34 L-.28 -.1 L0 -.5 L.28 -.1 L.54 -.34 L.46 .12 Q0 .24 -.46 .12 Z"), "#ffc738", { sh: 0.07, hi: 0.04 }); ink(svg("M-.47 .06 Q0 .18 .47 .06 L.46 .17 Q0 .29 -.46 .17 Z"), "#ff9f2e", { lw: 0.025 });
    for (const [x, y, q, col] of [[0, -0.05, 0.08, "#ff4f7d"], [-0.29, 0.02, 0.05, "#5ce0ff"], [0.29, 0.02, 0.05, "#5ce0ff"], [0, -0.53, 0.06, "#ff4f7d"], [-0.54, -0.37, 0.045, "#fff2a8"], [0.54, -0.37, 0.045, "#fff2a8"]]) { ink(ell(x, y, q), col, { lw: 0.022 }); ctx.fillStyle = "#fff"; ctx.fill(ell(x - q * 0.3 * LX, y - q * 0.3, q * 0.28)); } ctx.restore();
    for (let i = 0; i < 4; i++) { const a = t * (1.6 + i * 0.3) + i * 1.7, x = Math.cos(a) * (1.05 + i * 0.08), y = -0.55 + Math.sin(a * 1.7) * 0.35; ctx.fillStyle = "rgba(255,255,255,.6)"; ctx.fill(ell(x - 0.03, y - 0.04, 0.04, 0.025, 0.5)); ctx.fill(ell(x + 0.03, y - 0.04, 0.04, 0.025, -0.5)); ctx.fillStyle = "#1f2a14"; ctx.fill(ell(x, y, 0.035)); }
    gloss(-0.46, -0.52, 0.2, 0.09, -0.6, 0.7);
  },

  reaper(t, w, c, e) { // wind wraith with a crescent scythe
    const b = Math.sin(t * 2.6) * 0.05, ch = e && e.charging ? 1 : 0; ctx.translate(0, b); if (ch) ctx.rotate(0.28);
    for (let i = 0; i < 4; i++) { const y = 0.72 + i * 0.17, rx = 0.7 - i * 0.13, x = Math.sin(t * 5 + i) * 0.06; stroke((() => { const p = new Path2D(); p.ellipse(x, y, rx, rx * 0.26, 0, t * 7 + i, t * 7 + i + 4.6); return p; })(), i % 2 ? "#ffffff" : "#bfe6ff", 0.07); } // whirlwind instead of feet
    const s1 = Math.sin(t * 4) * 0.06, s2 = Math.sin(t * 4 + 1.5) * 0.06;
    ink(svg(`M-.3 -.6 C-1 -.3 -1.2 .2 ${-1.45 - ch * 0.3} ${0.3 + s1} L-1.05 .4 L${-1.2 - ch * 0.2} ${0.75 + s2} L-.72 .62 L${-0.62} ${0.98 + s1} L-.3 .72 L${-0.08} ${1.02 + s2} L.16 .7 L.42 ${0.9 + s1} C.62 .4 .58 -.2 .3 -.6 Z`), "#5b7fa8", { sh: 0.14, hi: 0.06 });
    stroke(svg("M-.34 -.2 Q-.6 .2 -.7 .52 M-.05 -.1 Q-.16 .3 -.16 .66 M.2 -.1 Q.26 .3 .22 .6"), "#3d5a85", 0.05);
    ctx.save(); ctx.translate(0.5, 0.05); ctx.rotate(-0.15 - w * 0.9 + ch * 1.1 + Math.sin(t * 2) * 0.05); // scythe
    limb([[-0.1, 0.8], [0.1, -0.1], [0.02, -1.05]], 0.085, "#8b6a4c");
    ink(svg("M-.06 -1.12 C.5 -1.4 1.1 -1.06 1.22 -.42 C.9 -.82 .46 -.94 .04 -.86 Z"), "#eaf6ff", { sh: 0.06, dark: "rgba(110,150,205,.7)" }); ctx.fillStyle = "#fff"; ctx.globalAlpha = 0.4 + w * 0.6; stroke(svg("M.3 -1.12 Q.9 -1.02 1.14 -.56"), "#ffffff", 0.035); ctx.globalAlpha = 1;
    ink(ell(-0.02, -1, 0.1), "#7be0ff", { lw: 0.03 }); ctx.restore();
    ink(svg("M-.62 -.38 C-.78 -1.02 -.3 -1.3 .04 -1.26 C.5 -1.22 .72 -.8 .6 -.34 Q.3 -.1 0 -.1 Q-.38 -.1 -.62 -.38 Z"), c, { sh: 0.14, hi: 0.07 });
    ink(svg("M-.66 -.8 Q-1.02 -1.1 -1.18 -.86 Q-.92 -.84 -.68 -.5 Z"), c, { sh: 0.05 });
    ink(svg("M-.24 -.5 C-.3 -.94 .02 -1.04 .22 -1 C.5 -.96 .56 -.66 .48 -.4 Q.12 -.18 -.24 -.5 Z"), "#141a3a", { lw: 0.035 });
    for (const x of [0.04, 0.36]) { ctx.fillStyle = alpha("#8ffcff", 0.35 + w * 0.3); ctx.fill(ell(x, -0.62, 0.13 + w * 0.05, 0.12)); ctx.fillStyle = "#e9ffff"; ctx.fill(ell(x, -0.62, 0.065, 0.085, 0.25)); }
    for (const [x, y] of [[0.42, 0.22], [0.52, -0.12]]) ink(ell(x, y, 0.11, 0.1), "#f1ecdc", { lw: 0.03, sh: 0.03 });
  },

  sovereign(t, w, c) { // porcelain monarch
    const b = Math.sin(t * 1.5) * 0.04; ctx.save(); ctx.translate(0, -0.42 + b); ctx.rotate(t * 0.25 + w * 0.5);
    for (let i = 0; i < 12; i++) { ctx.save(); ctx.rotate(i / 12 * TAU); const q = i % 2; ink(poly([[-0.07, -0.86], [0, -1.02 - q * 0.22 - w * 0.12], [0.07, -0.86], [0, -0.76]]), q ? "#ffd76b" : "#ffffff", { lw: 0.028, line: "#6d5a9c", sh: 0.025 }); ctx.restore(); } ctx.restore();
    stroke(ell(0, -0.42 + b, 0.72), "rgba(255,226,140,.85)", 0.045);
    ctx.translate(0, b);
    ink(svg("M-.34 -.2 C-.62 .1 -.86 .6 -1 .92 Q-.8 1.02 -.62 .92 Q-.42 1.06 -.2 .95 Q0 1.06 .2 .95 Q.42 1.06 .62 .92 Q.8 1.02 1 .92 C.86 .6 .62 .1 .34 -.2 Z"), c, { sh: 0.15, dark: "rgba(140,120,200,.5)" });
    stroke(svg("M-.3 .1 Q-.5 .5 -.6 .86 M.3 .1 Q.5 .5 .6 .86 M-.12 .2 L-.2 .9 M.12 .2 L.2 .9"), "#b7a8dc", 0.04);
    ink(svg("M-.13 -.1 L.13 -.1 L.17 .92 L0 1.02 L-.17 .92 Z"), "#8f6fd8", { lw: 0.03, sh: 0.05 }); for (let i = 0; i < 4; i++) ink(poly([[0, 0.1 + i * 0.2], [0.06, 0.17 + i * 0.2], [0, 0.24 + i * 0.2], [-0.06, 0.17 + i * 0.2]]), "#ffd76b", { lw: 0.018 });
    ink(svg("M-.72 .12 Q-.5 -.34 0 -.3 Q.5 -.34 .72 .12 Q.36 .02 0 .16 Q-.36 .02 -.72 .12 Z"), "#ffffff", { sh: 0.07, dark: "rgba(160,140,215,.5)" }); stroke(svg("M-.68 .09 Q-.36 -.01 0 .12 Q.36 -.01 .68 .09"), "#ffc94a", 0.045);
    mirror(s => { const y = 0.3 + Math.sin(t * 2 + s) * 0.07 - w * 0.5; ink(svg(`M.98 ${y} q.12 -.2 .2 -.02 q.12 .04 .06 .2 q-.1 .16 -.24 .06 q-.1 -.1 -.02 -.24 Z`), "#ffffff", { sh: 0.05, dark: "rgba(160,140,215,.5)" }); ctx.fillStyle = alpha("#c9a6ff", 0.35 + w * 0.5); ctx.fill(ell(1.12, y - 0.24, 0.1 + w * 0.09)); ctx.fillStyle = "#fff"; ctx.fill(ell(1.12, y - 0.24, 0.05 + w * 0.04)); });
    ink(svg("M-.4 -.98 L-.46 -1.44 L-.22 -1.18 L0 -1.62 L.22 -1.18 L.46 -1.44 L.4 -.98 Z"), "#ffd052", { sh: 0.07, hi: 0.03 });
    const mask = svg("M-.44 -.76 C-.46 -1.06 .46 -1.06 .44 -.76 C.44 -.4 .22 -.12 0 -.1 C-.22 -.12 -.44 -.4 -.44 -.76 Z"); ink(mask, "#fffdf8", { sh: 0.09, dark: "rgba(170,150,215,.55)" });
    mirror(() => { ink(svg("M.07 -.58 Q.2 -.72 .35 -.64 Q.24 -.5 .07 -.58 Z"), "#241545", { lw: 0.012 }); ctx.fillStyle = w > 0.1 ? "#ffd052" : "#b48cff"; ctx.fill(ell(0.21, -0.6, 0.04 + w * 0.015)); ctx.fillStyle = "rgba(255,130,160,.35)"; ctx.fill(ell(0.27, -0.42, 0.07, 0.045)); });
    stroke(svg("M.12 -.95 L.06 -.82 L.14 -.74 L.08 -.66"), "#d9a42e", 0.028); stroke(svg("M-.09 -.28 Q0 -.25 .09 -.28"), "#8a3f6a", 0.035);
    ink(ell(0, -1.14, 0.08), "#c06bff", { lw: 0.022 }); ctx.fillStyle = "#fff"; ctx.fill(ell(-0.02 * LX, -1.17, 0.025));
  },
};
function drawBossSprite(e, r, tint) {
  const t = e.anim, w = e.pattern && !e.charging && e.atkT !== undefined ? clamp(1 - e.atkT / 0.55, 0, 1) * (e.pattern === "spiral" ? 0.4 : 1) : 0;
  const dir = e.vdir || 1; ctx.save(); const l = LX, i = INK; LX = dir; INK = 2.1 / r;
  const k = 1 + w * 0.06; ctx.scale(r * dir * k, r * k);
  BOSS_ART[e.def.sprite](t, w, e.def.color, e);
  LX = l; INK = i; ctx.restore();
}

/* ---------------------------------------------------------------------------
   21c. HERO — a rain-coated kid with a flask on their back. The flask shows
   the real contents of the active tank, layer by layer.
   --------------------------------------------------------------------------- */
function flaskLiquid(blocks, cap, x, y, R, t) {
  const ball = ell(x, y, R); ctx.save(); ctx.clip(ball);
  const step = R * 2 / cap; let yy = y + R;
  blocks.forEach((b, i) => {
    const h = step * clamp(b.amt, 0, 1), col = waterColorHex(b.type), top = i === blocks.length - 1;
    ctx.fillStyle = b.type === "black" ? "#3b3550" : col; ctx.beginPath(); ctx.moveTo(x - R, yy + 1);
    const wv = Math.sin(t * 5 + i) * R * 0.07; ctx.lineTo(x - R, yy - h + wv); ctx.quadraticCurveTo(x, yy - h - wv * 1.6, x + R, yy - h - wv); ctx.lineTo(x + R, yy + 1); ctx.fill();
    if (top) { ctx.strokeStyle = "rgba(255,255,255,.7)"; ctx.lineWidth = R * 0.12; ctx.beginPath(); ctx.moveTo(x - R, yy - h + wv); ctx.quadraticCurveTo(x, yy - h - wv * 1.6, x + R, yy - h - wv); ctx.stroke(); }
    yy -= h;
  });
  ctx.restore();
}
const HERO = { coat: "#ffc928", coatDk: "#d8871c", boot: "#e8524a", skin: "#f7c9a0", hair: "#6b3a24", gun: "#ff7a3d" };
// o: fx,fy (facing), aim (angle), walk, moving, blocks, cap, rec (0..1), pump
function drawHero(o) {
  const t = VT, fx = o.fx, fy = o.fy, back = fy < -0.38, st = o.moving ? Math.sin(o.walk) : 0;
  const bob = o.moving ? -Math.abs(Math.cos(o.walk)) * 2.2 : Math.sin(t * 2.6) * 0.5, blink = (t % 3.4) < 0.12;
  const dark = "#2a1a3a"; ctx.save(); INK = 1.5; LX = 1;
  for (const s of (st > 0 ? [-1, 1] : [1, -1])) { // boots
    const x = s * 4.6 * (1 - Math.abs(fx) * 0.45) + fx * st * s * 4.5, y = 13.5 + fy * st * s * 2.2 - Math.max(0, st * s) * 2.6;
    ink(rrect(x - 3.8 + Math.min(0, fx * 2.4), y - 5.5, 7.6 + Math.abs(fx) * 2.4, 7.4, 3.2), HERO.boot, { sh: 1.4, hi: 0.7, line: dark });
  }
  ctx.translate(0, bob);
  const pack = () => {
    const x = -fx * 9.5 - (back ? 0 : (1 - Math.abs(fx)) * 6.5), y = -1 - Math.max(0, -fy) * 1.5, R = back ? 10.5 : 10;
    ink(rrect(x - 3.2, y - R - 5, 6.4, 7, 1.6), "#dff3ff", { line: dark, sh: 1 }); ink(rrect(x - 4, y - R - 8, 8, 5, 1.8), "#c98a4b", { line: dark, sh: 1.2 });
    ink(ell(x, y, R), "#e4f4ff", { line: dark }); ctx.fillStyle = "#b8d6ea"; ctx.fill(ell(x, y, R * 0.92));
    flaskLiquid(o.blocks, o.cap, x, y, R * 0.9, t);
    ctx.save(); ctx.clip(ell(x, y, R)); crescent(ell(x, y, R), -2, -2.4, "rgba(20,20,70,.28)"); ctx.restore();
    ctx.fillStyle = "rgba(255,255,255,.85)"; ctx.fill(ell(x - R * 0.42, y - R * 0.42, R * 0.2, R * 0.34, 0.75)); ctx.fill(ell(x - R * 0.6, y + R * 0.12, R * 0.09));
  };
  const gun = () => {
    const c = Math.cos(o.aim) < 0 ? -1 : 1, wc = o.blocks.length ? waterColorHex(o.blocks[0].type) : "#c7d6e4";
    ctx.save(); ctx.translate(fx * 1.5, 3 + Math.min(0, Math.sin(o.aim)) * 9); ctx.rotate(o.aim); ctx.scale(1, c); LX = 1; ctx.translate(-o.rec * 3.5, 0);
    ink(svg("M8 1 L12 1 L10.5 8 L7 8 Z"), "#b8472a", { line: dark });
    ink(rrect(4, -4.4, 15, 7.4, 2.6), HERO.gun, { sh: 1.6, hi: 0.9, line: dark });
    ink(rrect(7, -8.2, 8, 5, 2.4), wc === "#2a2a33" ? "#4a4460" : wc, { sh: 1.1, line: dark }); ctx.fillStyle = "rgba(255,255,255,.75)"; ctx.fill(rrect(8.4, -7.3, 3.4, 1.3, 0.6));
    ink(rrect(18, -3.4, 4.6, 5.4, 1.2), "#ffe07a", { line: dark, sh: 1 }); ink(rrect(22, -4.6, 3.2, 7.8, 1.4), "#3f5f8f", { line: dark, sh: 0.8 });
    ink(ell(8.5, 4.6, 3.1), HERO.skin, { line: dark, sh: 0.8 }); ctx.restore();
  };
  const body = () => {
    const p = svg("M-6 -6 Q-10.5 3 -11 10.5 Q0 14.5 11 10.5 Q10.5 3 6 -6 Z"); ink(p, HERO.coat, { sh: 2.8, hi: 1.2, line: dark, dark: "rgba(200,95,20,.55)" });
    ctx.save(); ctx.clip(p); stroke(svg("M-12 8.3 Q0 12.4 12 8.3"), "#fff3c0", 1.7);
    if (!back) { const cx = fx * 5; stroke(svg(`M${cx} -6 Q${cx * 1.2} 4 ${cx} 14`), HERO.coatDk, 1.2); ctx.fillStyle = "#7a3f1c"; for (const y of [-1, 4]) ctx.fill(ell(cx + 2.3, y, 1.1)); }
    ctx.restore();
  };
  const head = () => {
    const hx = fx * 1.8, hy = -14 + (o.moving ? 0.4 * st : 0);
    const hood = svg(`M${hx - 11.5} ${hy + 1} C${hx - 12.5} ${hy - 9} ${hx - 6 - fx * 3} ${hy - 13.5} ${hx - fx * 5} ${hy - 13.8} C${hx + 7 - fx * 3} ${hy - 13.5} ${hx + 12.5} ${hy - 8} ${hx + 11.5} ${hy + 1} C${hx + 11} ${hy + 8.5} ${hx + 5} ${hy + 10} ${hx} ${hy + 10} C${hx - 5} ${hy + 10} ${hx - 11} ${hy + 8.5} ${hx - 11.5} ${hy + 1} Z`);
    ink(hood, HERO.coat, { sh: 2.6, hi: 1.3, line: dark, dark: "rgba(200,95,20,.55)" });
    if (back) { stroke(svg(`M${hx} ${hy - 12} Q${hx + 1.5} ${hy - 2} ${hx} ${hy + 8}`), HERO.coatDk, 1.3); gloss(hx - 5, hy - 7, 2.6, 1.3, -0.6, 0.7); return; }
    const k = 1 - 0.24 * Math.abs(fx), px = hx + fx * 4.4, py = hy + 1.2 + fy * 1.1;
    const face = ell(px, py, 8.4 * k, 7.3); ink(face, HERO.skin, { line: "#b06a1c", lw: 1.3 });
    ctx.save(); ctx.clip(face); crescent(face, 0, 2.4, "rgba(120,50,60,.32)");
    ctx.fillStyle = HERO.hair; ctx.fill(svg(`M${px - 9} ${py - 8} L${px + 9} ${py - 8} L${px + 8} ${py - 3.4} Q${px + 4} ${py - 5.6} ${px + 2 + fx * 2} ${py - 2.6} Q${px} ${py - 5.4} ${px - 4} ${py - 3} Q${px - 6} ${py - 5} ${px - 9} ${py - 2.4} Z`));
    const ex = px + fx * 1.7, ey = py + 0.9 + fy * 0.6;
    for (const s of [-1, 1]) {
      const x = ex + s * 3.1 * k; ctx.fillStyle = "rgba(255,110,110,.5)"; ctx.fill(ell(x + s * 1.3, ey + 2.9, 1.7, 1));
      if (blink || o.hurt) stroke(svg(o.hurt ? `M${x - 1.4} ${ey - 1.2} L${x + 1.2 * s * -1} ${ey} L${x - 1.4} ${ey + 1.2}` : `M${x - 1.5} ${ey} Q${x} ${ey + 1} ${x + 1.5} ${ey}`), dark, 1.1);
      else { ctx.fillStyle = dark; ctx.fill(ell(x, ey, 1.55, 2.15)); ctx.fillStyle = "#fff"; ctx.fill(ell(x - 0.5, ey - 0.8, 0.65)); }
    }
    stroke(svg(o.hurt ? `M${ex - 1.3} ${ey + 4.4} Q${ex} ${ey + 3.2} ${ex + 1.3} ${ey + 4.4}` : `M${ex - 1.4} ${ey + 3.5} Q${ex} ${ey + 4.7} ${ex + 1.4} ${ey + 3.5}`), "#8a3a3a", 1);
    ctx.restore(); gloss(hx - 6 - fx * 2, hy - 8, 2.6, 1.3, -0.6, 0.75);
  };
  const up = Math.sin(o.aim) < -0.3;
  if (!back) pack(); if (up) gun(); body(); if (!back && !up) { head(); gun(); } else { head(); if (!up) gun(); } if (back) pack();
  ctx.restore();
}
const pv = { a: 0 }; // smoothed facing
function drawPlayer() {
  const x = sx(player.x), y = sy(player.y), r = player.radius;
  let d = ((player.face - pv.a + Math.PI * 3) % TAU + TAU) % TAU - Math.PI; pv.a += d * 0.28;
  const pumping = pumpHeld && nearestPool(), t = activeTank(), moving = player.walk !== pv.walk; pv.walk = player.walk;
  const o = { fx: Math.cos(pv.a), fy: Math.sin(pv.a), aim: Math.atan2(lastAim.y, lastAim.x), walk: player.walk, moving, blocks: t.blocks, cap: t.cap, rec: clamp(player.fireCd / 0.18, 0, 1), hurt: player.hurtFlash > 0 };
  const wade = pools.find(p => !p.empty && dist(player.x, player.y + 10, p.x, p.y) < p.r * 0.9 * (p.lv || 1)); // knee-deep in a pond
  if (!wade) groundShadow(x, y + r + 2, r * 1.15, 0.38);
  ctx.save(); if (wade) { ctx.beginPath(); ctx.rect(x - 70, y - 80, 140, 91); ctx.clip(); } ctx.translate(x, y);
  if (player.dashTimer > 0) { const a = Math.atan2(player.dashVY, player.dashVX); for (let i = 0; i < 5; i++) { const q = (i - 2) * 7; stroke(poly([[-Math.cos(a) * 18 - Math.sin(a) * q, -Math.sin(a) * 18 + Math.cos(a) * q], [-Math.cos(a) * (46 + (i % 2) * 16) - Math.sin(a) * q, -Math.sin(a) * (46 + (i % 2) * 16) + Math.cos(a) * q]], true), "rgba(255,255,255,.6)", 2.5); } }
  if (pumping) { const q = Math.sin(VT * 16) * 0.05; ctx.translate(0, 14); ctx.scale(1 + q, 1 - q); ctx.translate(0, -14); }
  if (player.hurtFlash > 0) {
    let s = artCache.get("heroHit"); if (!s) { const c = document.createElement("canvas"); c.width = c.height = 100 * DPR; s = { c, w: 100, h: 100 }; artCache.set("heroHit", s); }
    const g = s.c.getContext("2d"); g.globalCompositeOperation = "source-over"; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, s.c.width, s.c.height); g.setTransform(DPR, 0, 0, DPR, s.c.width / 2, s.c.height / 2);
    paintInto(g, () => drawHero(o)); g.globalCompositeOperation = "source-atop"; g.fillStyle = `rgba(255,70,80,${Math.min(0.75, player.hurtFlash * 3)})`; g.fillRect(-60, -60, 120, 120); stamp(s, 0, 0);
  } else drawHero(o);
  ctx.restore();
  if (wade) { const q = VT * 1.2 % 1; ctx.strokeStyle = "rgba(255,255,255,.9)"; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.ellipse(x, y + 10, 13, 4, 0, 0, Math.PI); ctx.stroke(); ctx.globalAlpha = 1 - q; ctx.beginPath(); ctx.ellipse(x, y + 10, 13 + q * 14, 4 + q * 6, 0, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; }
}

/* ---------------------------------------------------------------------------
   21d. WORLD — terrain is painted in chunks and cached, water is live
   --------------------------------------------------------------------------- */
const CHUNK = 360;
const chunkCache = new Map();
let terra = { patches: [], paths: [], dots: [] };
let splats = []; // wet marks left by the shots
function rngFrom(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const nearPath = (x, y, d) => terra.dots.some(q => Math.abs(q[0] - x) < d && Math.abs(q[1] - y) < d && dist2(q[0], q[1], x, y) < d * d);
function buildTerrain() {
  chunkCache.clear(); splats = []; artCache.delete("minimap");
  terra = { patches: [], paths: [], dots: [] };
  for (let i = 0; i < 230; i++) {
    const x = rand(-60, WORLD.w + 60), y = rand(-60, WORLD.h + 60), r = rand(50, 190), n = 11, pts = [];
    for (let k = 0; k < n; k++) { const a = k / n * TAU, q = r * rand(0.68, 1.22); pts.push([x + Math.cos(a) * q * 1.25, y + Math.sin(a) * q * 0.85]); }
    terra.patches.push({ x, y, r: r * 1.6, p: smooth(pts), c: i < 60 ? "dk2" : i < 130 ? "dk" : i < 200 ? "lt" : "lt2" });
  }
  for (const [a, b] of [[0, 3], [1, 3], [2, 3], [4, 3], [5, 3], [2, 5], [1, 4], [0, 2]]) {
    const A = pools[a], B = pools[b], L = dist(A.x, A.y, B.x, B.y), n = Math.round(L / 150), nx = -(B.y - A.y) / L, ny = (B.x - A.x) / L, pts = [];
    for (let i = 0; i <= n; i++) { const q = i / n, o = i && i < n ? rand(-46, 46) : 0; pts.push([A.x + (B.x - A.x) * q + nx * o, A.y + (B.y - A.y) * q + ny * o]); }
    const p = new Path2D(); p.moveTo(pts[0][0], pts[0][1]); let prev = pts[0];
    for (let i = 1; i < pts.length; i++) {
      const e = i === pts.length - 1 ? pts[i] : [(pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2]; p.quadraticCurveTo(pts[i][0], pts[i][1], e[0], e[1]);
      for (let k = 0; k < 7; k++) { const q = k / 7, u = 1 - q; terra.dots.push([u * u * prev[0] + 2 * u * q * pts[i][0] + q * q * e[0], u * u * prev[1] + 2 * u * q * pts[i][1] + q * q * e[1], rand(9, 25), rand(-16, 16), rand(-16, 16)]); } prev = e;
    }
    terra.paths.push(p);
  }
}
function paintChunk(cx, cy) {
  const M = 2, q = Math.min(DPR, 1.5), c = document.createElement("canvas"); c.width = c.height = Math.ceil((CHUNK + M * 2) * q);
  const g = c.getContext("2d", { alpha: false }), ox = cx * CHUNK, oy = cy * CHUNK, R = rngFrom((cx + 7) * 73856093 ^ (cy + 11) * 19349663);
  g.setTransform(q, 0, 0, q, (M - ox) * q, (M - oy) * q);
  paintInto(g, () => {
    ctx.fillStyle = PAL.base; ctx.fillRect(ox - M, oy - M, CHUNK + M * 2, CHUNK + M * 2);
    const hit = (x, y, r) => x + r > ox && x - r < ox + CHUNK && y + r > oy && y - r < oy + CHUNK;
    for (const p of terra.patches) if (hit(p.x, p.y, p.r)) { ctx.fillStyle = PAL[p.c]; ctx.globalAlpha = 0.6; ctx.fill(p.p); } ctx.globalAlpha = 1;
    const dots = terra.dots.filter(d => hit(d[0], d[1], 70));
    if (dots.length) { // trodden path: soft edge, dirt, worn middle
      ctx.lineCap = "round"; ctx.lineJoin = "round";
      for (const [col, w, e] of [[PAL.pathEdge, 45, 5], [PAL.pathDk, 38, 1], [PAL.path, 33, -1]]) { ctx.strokeStyle = ctx.fillStyle = col; ctx.lineWidth = w; for (const p of terra.paths) ctx.stroke(p); for (const d of dots) { ctx.beginPath(); ctx.arc(d[0] + d[3], d[1] + d[4], d[2] * 0.55 + e, 0, TAU); ctx.fill(); } }
      ctx.strokeStyle = PAL.pathLt; ctx.lineWidth = 11; ctx.globalAlpha = 0.45; for (const p of terra.paths) ctx.stroke(p); ctx.globalAlpha = 1;
      for (const d of dots) { ctx.fillStyle = PAL.pathDk; ctx.fill(ell(d[0] + d[4] * 0.8, d[1] + d[3] * 0.8, d[2] * 0.11 + 0.6, d[2] * 0.08 + 0.4)); }
    }
    for (let i = 0; i < 74; i++) { // blades, clover, specks
      const x = ox + 9 + R() * (CHUNK - 18), y = oy + 12 + R() * (CHUNK - 18), k = R(), s = 0.75 + R() * 0.7;
      if (nearPath(x, y, 26) || pools.some(p => dist2(x, y, p.x, p.y) < (p.r + 34) ** 2)) continue;
      if (k < 0.62) for (const [dx, col] of [[1.3, PAL.bladeDk], [0, k < 0.3 ? PAL.blade : PAL.lt2]]) { ctx.strokeStyle = col; ctx.lineWidth = 1.7; ctx.lineCap = "round"; ctx.beginPath(); for (const [a, h] of [[-3.4, -5], [0, -7.5], [3.2, -4.6]]) { ctx.moveTo(x + dx + a * 0.35 * s, y + dx); ctx.quadraticCurveTo(x + dx + a * 0.5 * s, y + dx + h * 0.6 * s, x + dx + a * s, y + dx + h * s); } ctx.stroke(); }
      else if (k < 0.84) { ctx.fillStyle = PAL.dk2; for (let j = 0; j < 3; j++) { const a = j * 2.1 + k * 40; ctx.fill(ell(x + Math.cos(a) * 2.6 * s, y + Math.sin(a) * 2 * s, 2.5 * s, 1.9 * s)); } }
      else { const col = PAL.petal[Math.floor(k * 100) % 4]; for (let j = 0; j < 3; j++) { ctx.fillStyle = PAL.bladeDk; ctx.fill(ell(x + (j * 5 - 5) * s + 0.7, y + (j % 2) * 4 + 1, 1.8)); ctx.fillStyle = col; ctx.fill(ell(x + (j * 5 - 5) * s, y + (j % 2) * 4, 1.6)); } }
    }
    for (const p of pools) if (hit(p.x, p.y, p.r + 60)) { // pond banks
      blobPath(p.x, p.y + 3, p.r + 25, p.wob); ctx.fillStyle = PAL.dk2; ctx.fill();
      blobPath(p.x, p.y, p.r + 18, p.wob); ctx.fillStyle = PAL.pathDk; ctx.fill();
      blobPath(p.x, p.y, p.r + 14, p.wob); ctx.fillStyle = PAL.sand; ctx.fill();
      blobPath(p.x, p.y + 2, p.r + 4, p.wob); ctx.fillStyle = PAL.mud; ctx.fill();
      for (let i = 0; i < 26; i++) { const a = i / 26 * TAU, k = p.r * p.wob[Math.floor(i / 26 * 14) % 14] + 10; ctx.fillStyle = i % 3 ? alpha(PAL.pathDk, 0.6) : "#fff3cf"; ctx.fill(ell(p.x + Math.cos(a) * k, p.y + Math.sin(a) * k, 1.5 + (i % 4) * 0.3, 1.1)); }
    }
  });
  return c;
}
function drawGround() {
  const x0 = Math.floor(cam.x / CHUNK), y0 = Math.floor(cam.y / CHUNK), x1 = Math.floor((cam.x + W) / CHUNK), y1 = Math.floor((cam.y + H) / CHUNK), size = CHUNK + 4;
  const get = (cx, cy) => { const k = cx + ":" + cy; let c = chunkCache.get(k); if (!c) c = paintChunk(cx, cy); else chunkCache.delete(k); chunkCache.set(k, c); return c; };
  for (let cx = x0; cx <= x1; cx++) for (let cy = y0; cy <= y1; cy++) ctx.drawImage(get(cx, cy), Math.round(sx(cx * CHUNK) * DPR) / DPR - 2, Math.round(sy(cy * CHUNK) * DPR) / DPR - 2, size, size);
  let done = false; // one chunk per frame just outside the view, so walking never stutters
  for (let cx = x0 - 1; cx <= x1 + 1 && !done; cx++) for (let cy = y0 - 1; cy <= y1 + 1; cy++) if (!chunkCache.has(cx + ":" + cy)) { get(cx, cy); done = true; break; }
  const cap = (x1 - x0 + 3) * (y1 - y0 + 3) + 6; while (chunkCache.size > cap) chunkCache.delete(chunkCache.keys().next().value);
}
function drawWorldEdge() {
  ctx.fillStyle = PAL.outside;
  if (cam.x < 0) ctx.fillRect(0, 0, -cam.x, H); if (cam.y < 0) ctx.fillRect(0, 0, W, -cam.y);
  if (cam.x + W > WORLD.w) ctx.fillRect(sx(WORLD.w), 0, W, H); if (cam.y + H > WORLD.h) ctx.fillRect(0, sy(WORLD.h), W, H);
}
// drifting cloud shade + floating pollen, then the edge vignette
function drawAir() {
  const s = bake("cloud", 320, 200, () => { for (const [x, y, r] of [[-70, 10, 78], [10, -20, 92], [80, 18, 74]]) { const g = ctx.createRadialGradient(x, y, r * 0.3, x, y, r); g.addColorStop(0, "rgba(14,30,66,.16)"); g.addColorStop(1, "rgba(14,30,66,0)"); ctx.fillStyle = g; ctx.fillRect(-160, -100, 320, 200); } });
  const PW = 1500, PH = 1300; for (let i = 0; i < 5; i++) { const x = ((i * 613 + VT * 16 - cam.x) % PW + PW) % PW - 330, y = ((i * 431 + VT * 6 - cam.y) % PH + PH) % PH - 220; stamp(s, x, y, 1.9); }
  ctx.fillStyle = "#fffbd0"; for (let i = 0; i < 16; i++) { const x = ((i * 137 + VT * (8 + i % 5) - cam.x * 1.08) % (W + 40) + W + 40) % (W + 40) - 20, y = ((i * 251 + Math.sin(VT * 0.8 + i) * 22 - cam.y * 1.08) % (H + 40) + H + 40) % (H + 40) - 20; ctx.globalAlpha = 0.25 + 0.25 * Math.sin(VT * 1.7 + i * 1.3); ctx.beginPath(); ctx.arc(x, y, 1.1 + (i % 3) * 0.5, 0, TAU); ctx.fill(); } ctx.globalAlpha = 1;
}
function drawVignette() {
  if (!vignetteGrad) { vignetteGrad = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.5, W / 2, H / 2, Math.hypot(W, H) * 0.56); vignetteGrad.addColorStop(0, "rgba(10,24,60,0)"); vignetteGrad.addColorStop(1, "rgba(10,24,60,.38)"); }
  ctx.fillStyle = vignetteGrad; ctx.fillRect(0, 0, W, H);
}

const TALL = new Set(["tree", "pine", "blossom", "bush", "rock", "reed", "log"]);
function decoSprite(d) {
  const v = d.v || 0;
  switch (d.kind) {
    case "tree": case "blossom": return bake(d.kind + v, 84, 104, () => { INK = 1.8; ctx.translate(0, 40);
      ink(svg("M-5 0 Q-3 -10 -6 -24 L6 -24 Q3 -10 6 0 Q10 4 12 5 L-12 5 Q-8 4 -5 0 Z"), PAL.trunk, { sh: 2.4 });
      const c = d.kind === "tree" ? PAL.leaf[v % 3] : PAL.blossom, p = scallop(0, -46, 30, 27, 9, 0.24, v); ink(p, c, { sh: 7, hi: 2.4 });
      ctx.save(); ctx.clip(p); ctx.fillStyle = tintc(c, 0.28); ctx.fill(scallop(-9, -55, 15, 11, 7, 0.28, 1)); ctx.fillStyle = shade(c, 0.22); for (const [x, y] of [[12, -38], [-14, -34], [4, -28], [19, -52]]) { ctx.beginPath(); ctx.arc(x, y, 4.5, 0.3, 2.7); ctx.lineWidth = 2; ctx.strokeStyle = shade(c, 0.3); ctx.stroke(); }
      if (d.kind === "blossom") { ctx.fillStyle = "#fff0f6"; for (const [x, y] of [[-14, -58], [4, -62], [16, -44], [-2, -42], [-20, -42], [10, -30]]) ctx.fill(ell(x, y, 2.3)); }
      else if (v === 2) { for (const [x, y] of [[-12, -44], [10, -56], [15, -36]]) ink(ell(x, y, 3.4), "#ff6b5e", { lw: 1.2, hi: 0.8 }); } ctx.restore(); });
    case "pine": return bake("pine" + v, 74, 112, () => { INK = 1.8; ctx.translate(0, 46); ink(rrect(-5, -14, 10, 19, 3), PAL.trunk, { sh: 2.4 });
      for (const [y, w, h] of [[-10, 29, 34], [-32, 23, 32], [-54, 16, 30]]) ink(svg(`M0 ${y - h} Q${w * 0.35} ${y - h * 0.4} ${w} ${y - 2} Q${w * 0.72} ${y + 5} ${w * 0.45} ${y} Q${w * 0.2} ${y + 6} 0 ${y + 1} Q${-w * 0.2} ${y + 6} ${-w * 0.45} ${y} Q${-w * 0.72} ${y + 5} ${-w} ${y - 2} Q${-w * 0.35} ${y - h * 0.4} 0 ${y - h} Z`), PAL.pine, { sh: 4.5, hi: 2 }); });
    case "bush": return bake("bush" + v, 58, 42, () => { INK = 1.7; const c = PAL.leaf[v % 3], p = scallop(0, 2, 21, 13, 9, 0.28, v); ink(p, c, { sh: 4.5, hi: 1.8 }); ctx.save(); ctx.clip(p); ctx.fillStyle = tintc(c, 0.25); ctx.fill(scallop(-6, -3, 9, 5, 6, 0.3)); if (v !== 1) { for (const [x, y] of [[-9, 4], [5, -3], [11, 5], [0, 8]]) ink(ell(x, y, 2.3), v ? "#ffd95a" : "#ff6b7d", { lw: 0.9, hi: 0.6 }); } ctx.restore(); });
    case "rock": return bake("rock" + v, 48, 40, () => { INK = 1.7; const p = v % 2 ? svg("M-17 11 Q-19 0 -10 -7 Q-4 -13 5 -10 Q16 -7 17 5 Q18 12 12 12 Z") : svg("M-15 11 L-13 -3 L-4 -12 L7 -10 L15 1 L16 11 Z"); ink(p, PAL.rock, { sh: 4, hi: 2 }); ctx.save(); ctx.clip(p); ctx.fillStyle = PAL.leaf[2]; ctx.fill(svg("M-14 -4 Q-8 -14 3 -13 Q9 -10 6 -7 Q2 -9 0 -5 Q-3 -8 -6 -3 Q-9 -5 -14 -1 Z")); stroke(svg("M2 -2 L6 3 L3 8"), shade(PAL.rock, 0.4), 1.4); ctx.restore(); });
    case "log": return bake("log", 66, 40, () => { INK = 1.7; ink(rrect(-24, -8, 44, 17, 7), PAL.trunk, { sh: 4, hi: 1.5 }); stroke(svg("M-16 -2 L2 -2 M-8 3 L8 3"), shade(PAL.trunk, 0.35), 1.4); ink(ell(20, 0.5, 6, 8.5), "#e3b57e", { sh: 1 }); stroke(ell(20, 0.5, 3, 4.6), "#b07c48", 1.1); ink(svg("M-14 -8 Q-10 -15 -5 -8 Z"), "#ff8a6b", { lw: 1.2 }); ink(svg("M-5 -8 Q-2 -13 2 -8 Z"), "#ffb45e", { lw: 1.2 }); });
    case "flower": return bake("flower" + v, 32, 30, () => { INK = 1.1; const c = PAL.petal[v % 4]; for (const [x, y, s] of v % 2 ? [[-6, 3, 0.8], [6, 0, 1], [-1, -6, 0.75]] : [[0, 0, 1.15]]) { stroke(poly([[x, y], [x + 0.5, y + 8]], true), PAL.bladeDk, 1.6); const p = scallop(x, y, 4.4 * s, 4 * s, 5, 0.75, 0.3); ink(p, c, { sh: 1 }); ink(ell(x, y, 1.8 * s), c === "#ffd95a" ? "#ff9a3d" : "#ffe27a", { lw: 0.6 }); } });
    case "shroom": return bake("shroom" + v, 34, 32, () => { INK = 1.2; for (const [x, y, s] of [[-5, 3, 1], [5, 5, 0.7]]) { ink(rrect(x - 2 * s, y - 1, 4 * s, 7 * s, 1.5), "#fff1d8", { sh: 0.8 }); ink(svg(`M${x - 6 * s} ${y} Q${x} ${y - 12 * s} ${x + 6 * s} ${y} Q${x} ${y + 2.4 * s} ${x - 6 * s} ${y} Z`), v % 2 ? "#6fc3ff" : "#ff7a6b", { sh: 1.2 }); ctx.fillStyle = "#fff"; ctx.fill(ell(x - 1.6 * s, y - 2.6 * s, 1.1 * s)); ctx.fill(ell(x + 2 * s, y - 1.6 * s, 0.8 * s)); } });
    case "fern": return bake("fern" + v, 44, 34, () => { INK = 1.1; for (const a of [-1.1, -0.5, 0.1, 0.6, 1.15]) { ctx.save(); ctx.translate(0, 10); ctx.rotate(a); ink(svg("M-1 0 Q-5 -9 0 -20 Q5 -9 1 0 Z"), PAL.leaf[(v + 1) % 3], { sh: 1.4 }); stroke(svg("M0 -2 L0 -16"), tintc(PAL.leaf[(v + 1) % 3], 0.35), 0.9); ctx.restore(); } });
    case "stone": return bake("stone" + v, 26, 20, () => { INK = 1.3; ink(ell(0, 0, 8, 5.6), PAL.rock, { sh: 1.8, hi: 1 }); });
    case "reed": return bake("reed", 34, 54, () => { INK = 1; for (const [x, h, l] of [[-6, 20, -4], [0, 30, 1], [6, 23, 5]]) { stroke(svg(`M${x} 20 Q${x} ${20 - h * 0.6} ${x + l} ${20 - h}`), PAL.bladeDk, 3.4); stroke(svg(`M${x} 20 Q${x} ${20 - h * 0.6} ${x + l} ${20 - h}`), PAL.leaf[2], 1.8); } for (const [x, y] of [[1, -12], [11, -4]]) ink(rrect(x - 2.3, y - 7, 4.6, 11, 2.2), "#9a5f35", { sh: 1.2, hi: 0.6 }); });
    default: return bake("tuft" + v, 26, 22, () => { for (const [dx, col, w] of [[0, PAL.bladeDk, 3.4], [0, PAL.blade, 1.9]]) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = "round"; ctx.beginPath(); for (const [a, h] of [[-7, -7], [-3, -11], [1, -13], [4.5, -10], [8, -6]]) { ctx.moveTo(a * 0.4, 6); ctx.quadraticCurveTo(a * 0.5, 0, a, 5 + h); } ctx.stroke(); } });
  }
}
const DECO_BASE = { tree: 34, blossom: 34, pine: 38, bush: 6, rock: 4, log: 4, reed: 14 }; // sprite centre above its foot
const DECO_SHADOW = { tree: 24, blossom: 24, pine: 20, bush: 21, rock: 16, log: 25 };
function drawDeco(d) {
  const x = sx(d.x), y = sy(d.y), s = d.s, sp = decoSprite(d), up = DECO_BASE[d.kind] || 0;
  if (!TALL.has(d.kind)) { stamp(sp, x, y, s); return; }
  if (DECO_SHADOW[d.kind]) groundShadow(x + 3 * s, y + 9 * s, DECO_SHADOW[d.kind] * s, 0.26);
  let want = 1; // crowns turn see-through when someone is behind them
  if (up > 30) { const bx = d.x, by = d.y - up * s, hid = q => Math.abs(q.x - bx) < 34 * s && Math.abs(q.y - by) < 36 * s; if ((player && G.state !== "menu" && hid(player)) || enemies.some(hid)) want = 0.42; }
  d.a = d.a === undefined ? want : d.a + (want - d.a) * 0.15;
  ctx.save(); ctx.globalAlpha = d.a; ctx.translate(x, y + 8 * s);
  if (up > 10) ctx.transform(1, 0, Math.sin(VT * 1.3 + d.h) * (d.kind === "reed" ? 0.1 : 0.022), 1, 0, 0);
  stamp(sp, 0, -(up + 8 - (up > 30 ? 0 : 6)) * s, s); ctx.restore();
}

// smooth organic blob outline through the pool's precomputed wobble samples
function blobPath(x, y, r, wob) {
  const n = wob.length, pts = [];
  for (let i = 0; i < n; i++) { const a = i / n * 6.28; pts.push([x + Math.cos(a) * r * wob[i], y + Math.sin(a) * r * wob[i]]); }
  ctx.beginPath();
  ctx.moveTo((pts[0][0] + pts[n - 1][0]) / 2, (pts[0][1] + pts[n - 1][1]) / 2);
  for (let i = 0; i < n; i++) { const c = pts[i], q = pts[(i + 1) % n]; ctx.quadraticCurveTo(c[0], c[1], (c[0] + q[0]) / 2, (c[1] + q[1]) / 2); }
  ctx.closePath();
}
function labelPill(x, y, text, color, dot) {
  ctx.font = `700 12px ${FONT_UI}`; const w = ctx.measureText(text).width + (dot ? 30 : 18);
  ink(rrect(x - w / 2, y - 10, w, 20, 10), "#1b2f55", { lw: 1.4, line: "#101a38" });
  if (dot) ink(svg(`M${x - w / 2 + 12} ${y - 6} Q${x - w / 2 + 17} ${y} ${x - w / 2 + 16} ${y + 2.5} Q${x - w / 2 + 12} ${y + 7} ${x - w / 2 + 8} ${y + 2.5} Q${x - w / 2 + 7} ${y} ${x - w / 2 + 12} ${y - 6} Z`), dot, { lw: 0.8, line: "#0d1530" });
  ctx.fillStyle = color; ctx.textAlign = "center"; ctx.textBaseline = "alphabetic"; ctx.fillText(text, x + (dot ? 6 : 0), y + 4.3);
}
function drawPool(p) {
  if (!onScreen(p.x, p.y, p.r + 90)) return;
  const x = sx(p.x), y = sy(p.y), r = p.r, t = VT;
  ctx.save();
  if (p.empty) {
    blobPath(x, y, r + 2, p.wob); ctx.fillStyle = "#8a6a45"; ctx.fill(); ctx.save(); ctx.clip();
    blobPath(x, y + 9, r - 6, p.wob); ctx.fillStyle = "#74573a"; ctx.fill(); blobPath(x, y + 12, r * 0.62, p.wob); ctx.fillStyle = "#634a33"; ctx.fill();
    const cr = svg(`M${x - r * 0.75} ${y - r * 0.3} l${r * 0.4} ${r * 0.25} l${r * 0.4} ${-r * 0.32} l${r * 0.5} ${r * 0.12} M${x - r * 0.35} ${y - r * 0.05} l${r * 0.08} ${r * 0.5} l${-r * 0.3} ${r * 0.3} M${x - r * 0.27} ${y + r * 0.45} l${r * 0.45} ${-r * 0.12} l${r * 0.2} ${r * 0.35} M${x + r * 0.18} ${y + r * 0.33} l${r * 0.1} ${-r * 0.4} l${r * 0.4} ${r * 0.2}`);
    ctx.save(); ctx.translate(0, 1.5); stroke(cr, "#a5835a", 3); ctx.restore(); stroke(cr, "#46321f", 2.4); ctx.restore();
    if (p.raining > 0) drawRain(x, y, r, waterColorHex(p.refillTo || "blue")); else labelPill(x, y + r + 24, Math.ceil(p.cooldown) + "s", "#ffe3b0", "#8fa3b8");
    ctx.restore(); return;
  }
  const col = waterColorHex(p.color), lvl = 0.74 + 0.26 * clamp(p.vol / p.max, 0, 1), R = r * (p.lv = p.lv === undefined ? lvl : p.lv + (lvl - p.lv) * 0.08);
  blobPath(x, y, r + 1, p.wob); ctx.fillStyle = mixc(PAL.mud, col, 0.22); ctx.fill(); // wet bed shows as the level drops
  blobPath(x, y, R, p.wob);
  const g = ctx.createRadialGradient(x - r * 0.1, y + r * 0.15, r * 0.1, x, y, r * 1.1); g.addColorStop(0, shade(col, 0.34)); g.addColorStop(0.55, shade(col, 0.1)); g.addColorStop(1, tintc(col, 0.3)); ctx.fillStyle = g; ctx.fill();
  ctx.save(); ctx.clip();
  ctx.save(); ctx.translate(0, 7); ctx.lineWidth = 9; blobPath(x, y - 7, R, p.wob); ctx.strokeStyle = alpha(shade(col, 0.6), 0.35); ctx.stroke(); ctx.restore(); // bank shadow
  ctx.lineCap = "round"; ctx.strokeStyle = alpha(tintc(col, 0.7), 0.5); ctx.lineWidth = 2.6; // caustics
  for (let i = 0; i < 9; i++) { const a = i * 2.4, q = r * (0.2 + (i * 0.29 % 0.62)), cx = x + Math.cos(a) * q + Math.sin(t * 0.7 + i) * 5, cy = y + Math.sin(a) * q * 0.9, w = 9 + (i % 3) * 5, h = Math.sin(t * 1.6 + i * 1.3) * 3.2; ctx.globalAlpha = 0.45 + 0.35 * Math.sin(t * 1.1 + i * 2); ctx.beginPath(); ctx.moveTo(cx - w, cy); ctx.quadraticCurveTo(cx - w / 2, cy - 4 - h, cx, cy); ctx.quadraticCurveTo(cx + w / 2, cy + 4 + h, cx + w, cy); ctx.stroke(); }
  for (let i = 0; i < 2; i++) { const q = (t * 0.32 + i * 0.5) % 1, cx = x + Math.cos(i * 2.6 + Math.floor(t * 0.32 + i * 0.5) * 1.9) * r * 0.42, cy = y + Math.sin(i * 1.3 + Math.floor(t * 0.32 + i * 0.5) * 2.3) * r * 0.36; ctx.globalAlpha = (1 - q) * 0.75; ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(cx, cy, 4 + q * 24, 2.5 + q * 16, 0, 0, TAU); ctx.stroke(); }
  ctx.globalAlpha = 0.5; ctx.fillStyle = "#fff"; ctx.fill(ell(x - r * 0.42, y - r * 0.5, r * 0.27, r * 0.075, -0.45)); ctx.fill(ell(x - r * 0.1, y - r * 0.63, r * 0.07, r * 0.04, -0.2));
  for (let i = 0; i < 6; i++) { const q = Math.max(0, Math.sin(t * 2.2 + i * 1.9)), a = i * 1.7 + p.x, rr = r * (0.3 + (i * 0.17 % 0.5)), gx = x + Math.cos(a) * rr, gy = y + Math.sin(a) * rr; ctx.globalAlpha = q; const z = 5 * q; ctx.beginPath(); ctx.moveTo(gx, gy - z); ctx.quadraticCurveTo(gx, gy, gx + z, gy); ctx.quadraticCurveTo(gx, gy, gx, gy + z); ctx.quadraticCurveTo(gx, gy, gx - z, gy); ctx.quadraticCurveTo(gx, gy, gx, gy - z); ctx.fill(); }
  ctx.globalAlpha = 1; ctx.restore();
  const pad = bake("pad", 40, 30, () => { INK = 1.4; ink(svg("M0 0 L14 -5 A15 10 0 1 1 8 -8.6 Z"), PAL.leaf[0], { sh: 2, hi: 1.2 }); stroke(svg("M0 0 L-9 3 M0 0 L-6 -5 M0 0 L3 7"), tintc(PAL.leaf[0], 0.3), 1); ink(scallop(-5, -3, 4, 3, 6, 0.7), "#ffd0e6", { lw: 1, sh: 0.8 }); ctx.fillStyle = "#ffd95a"; ctx.fill(ell(-5, -3, 1.3)); });
  for (let i = 0; i < 2; i++) { const a = p.x + i * 2.4 + 0.6; stamp(pad, x + Math.cos(a) * R * 0.66 + Math.sin(t * 0.6 + i) * 2, y + Math.sin(a) * R * 0.62 + Math.cos(t * 0.8 + i) * 1.4, 1 - i * 0.25); }
  blobPath(x, y, R + 0.5, p.wob); ctx.lineWidth = 2.6; ctx.strokeStyle = "rgba(255,255,255,.9)"; ctx.stroke(); // foam: a steady rim, thicker where it laps
  ctx.lineCap = "round"; ctx.lineWidth = 5; ctx.setLineDash([26, 46, 12, 60]); ctx.lineDashOffset = -t * 4; ctx.stroke(); ctx.setLineDash([]);
  if (G.state !== "menu") labelPill(x, y + r + 24, Math.ceil(p.vol) + "/" + p.max, "#ffffff", col);
  ctx.restore();
}
function drawRain(x, y, r, col) {
  const b = Math.sin(VT * 3) * 2; ctx.save(); ctx.strokeStyle = tintc(col, 0.25); ctx.lineWidth = 2.6; ctx.lineCap = "round";
  for (let i = 0; i < 16; i++) { const q = (VT * 2.1 + i * 0.37) % 1, rx = x - r * 0.72 + (i * 53 % 100) / 100 * r * 1.44, y0 = y - r * 0.75, ry = y0 + q * r * 1.35; ctx.globalAlpha = 0.9; ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 2, ry + 10); ctx.stroke(); if (q > 0.86) { ctx.beginPath(); ctx.ellipse(rx - 2, y0 + r * 1.45, 6, 2.6, 0, 0, TAU); ctx.stroke(); } } ctx.globalAlpha = 1;
  INK = 2; ctx.translate(x, y - r * 0.72 + b); ink(svg(`M-50 0 q-14 -4 -9 -18 q6 -11 20 -8 q6 -21 29 -20 q21 1 25 18 q17 -7 26 5 q8 14 -7 23 Z`), "#e6eefc", { sh: 7, dark: "rgba(110,135,190,.6)", hi: 2 }); ctx.restore();
}

/* ---------------------------------------------------------------------------
   21e. PICKUPS
   --------------------------------------------------------------------------- */
const HEART = "M0 .8 C-.5 .42 -1 .05 -1 -.38 C-1 -.78 -.7 -.95 -.48 -.95 C-.22 -.95 -.06 -.78 0 -.6 C.06 -.78 .22 -.95 .48 -.95 C.7 -.95 1 -.78 1 -.38 C1 .05 .5 .42 0 .8 Z";
function drawGem(g) {
  const s = g.big ? 12 : 7.5, c = g.big ? "#ff6fc4" : "#4fd8ff", x = sx(g.x), y = sy(g.y), b = Math.sin(g.t * 4) * 2;
  const sp = bake("gem" + (g.big ? 1 : 0), s * 3, s * 3.2, () => { INK = 1.4; const p = poly([[0, -s * 1.15], [s * 0.85, -s * 0.35], [s * 0.6, s * 0.65], [0, s * 1.15], [-s * 0.6, s * 0.65], [-s * 0.85, -s * 0.35]]); ink(p, c); ctx.save(); ctx.clip(p); ctx.fillStyle = tintc(c, 0.6); ctx.fill(poly([[0, -s * 1.15], [-s * 0.85, -s * 0.35], [-s * 0.3, -s * 0.2]])); ctx.fillStyle = tintc(c, 0.35); ctx.fill(poly([[0, -s * 1.15], [-s * 0.3, -s * 0.2], [s * 0.35, -s * 0.2], [s * 0.85, -s * 0.35]])); ctx.fillStyle = shade(c, 0.28); ctx.fill(poly([[s * 0.85, -s * 0.35], [s * 0.35, -s * 0.2], [0, s * 1.15], [s * 0.6, s * 0.65]])); ctx.fillStyle = shade(c, 0.1); ctx.fill(poly([[-s * 0.85, -s * 0.35], [-s * 0.3, -s * 0.2], [0, s * 1.15], [-s * 0.6, s * 0.65]])); ctx.restore(); });
  groundShadow(x, y + s + 5, s * 0.75, 0.24); glowDot(x, y + b, s * 2, c, 0.45); stamp(sp, x, y + b);
  const q = Math.sin(g.t * 2.2); if (q > 0.75) { ctx.globalAlpha = (q - 0.75) * 4; ctx.fillStyle = "#fff"; drawStar(x - s * 0.35, y + b - s * 0.5, s * 0.75, s * 0.14, 4); ctx.fill(); ctx.globalAlpha = 1; }
}
function drawHeartDrop(h) {
  const x = sx(h.x), y = sy(h.y), s = h.big ? 15 : 9.5, b = Math.sin(h.t * 4) * 3, q = 1 + 0.08 * Math.max(0, Math.sin(h.t * 7));
  const sp = bake("heart" + (h.big ? 1 : 0), s * 3, s * 3, () => { ctx.scale(s, s); INK = 1.6 / s; const p = svg(HEART); ink(p, h.big ? "#ff3f63" : "#ff6b83", { sh: 0.22, hi: 0.1 }); gloss(-0.5, -0.52, 0.2, 0.13, -0.6, 0.9); if (h.big) { ctx.fillStyle = "#fff"; ctx.fill(rrect(-0.1, -0.42, 0.2, 0.7, 0.08)); ctx.fill(rrect(-0.35, -0.17, 0.7, 0.2, 0.08)); } });
  groundShadow(x, y + s + 6, s * 0.8, 0.26); glowDot(x, y + b, s * 2, "#ff5a7a", 0.4); stamp(sp, x, y + b, q);
}
function drawChest(c) {
  const x = sx(c.x), y = sy(c.y), hop = Math.abs(Math.sin(c.t * 2.6)) * 4, wt = c.requiredType && WATER_TYPES[c.requiredType], col = wt ? (wt.key === "black" ? "#5a5274" : wt.color) : c.boss ? "#ffc738" : "#c98a4b", k = c.requiredType ? 1.25 : c.boss ? 1.2 : 1;
  const sp = bake("chest" + col, 56, 50, () => { INK = 1.6; const metal = wt || c.boss ? "#ffd766" : "#dfe7f2";
    ink(rrect(-16, -2, 32, 16, 3), "#a8683a", { sh: 3.4, hi: 1.2 }); stroke(svg("M-14 6 L14 6"), "#7a4526", 1.3);
    const lid = svg("M-17.5 -1 Q-18 -15 0 -15 Q18 -15 17.5 -1 Z"); ink(lid, wt || c.boss ? col : "#bb7740", { sh: 3, hi: 1.8 });
    if (wt) { ctx.save(); ctx.clip(lid); ctx.fillStyle = "rgba(255,255,255,.45)"; ctx.fill(svg("M-18 -5 Q-9 -9 0 -5 T18 -5 L18 -7.5 Q9 -3.5 0 -7.5 T-18 -7.5 Z")); ctx.restore(); }
    for (const q of [-12.5, 8.5]) { ink(rrect(q, -14, 4.5, 28, 1.4), metal, { lw: 1.1, sh: 1 }); } ink(rrect(-18, -3, 36, 4.4, 1.6), metal, { lw: 1.1, sh: 1.1 });
    ink(rrect(-4.4, -4.6, 8.8, 10, 2.6), wt ? col : metal, { lw: 1.3, sh: 1.6, hi: 0.8 }); ctx.fillStyle = "#2a1a3a"; ctx.fill(ell(0, -0.6, 1.6)); ctx.fill(rrect(-0.8, -0.4, 1.6, 4, 0.6)); gloss(-10, -11, 3, 1.3, -0.4, 0.6); });
  groundShadow(x, y + 14 * k, 17 * k, 0.32); if (wt || c.boss) glowDot(x, y - 2 - hop, 40, col, 0.42 + 0.14 * Math.sin(c.t * 4)); stamp(sp, x, y - hop, k);
  if (wt) for (let i = 0; i < 4; i++) { const a = c.t * 1.4 + i * 1.57, z = 2.4 + 1.8 * Math.sin(c.t * 4 + i * 2); ctx.fillStyle = "#fff"; drawStar(x + Math.cos(a) * 31, y - 4 + Math.sin(a) * 21, Math.max(0.6, z), Math.max(0.2, z * 0.25), 4); ctx.fill(); }
}

/* ---------------------------------------------------------------------------
   21f. ENEMIES ON THE FIELD
   --------------------------------------------------------------------------- */
function drawFlame(x, y, s, ph) {
  const n = Math.floor((VT * 12 + ph * 3) % 6), sp = bake("flame" + n, 30, 40, () => { INK = 1.3; const w = Math.sin(n / 6 * TAU) * 3; ink(svg(`M-7 12 Q-11 2 -4 -5 Q-3 -1 -1 -2 Q-2 -10 ${w} -16 Q${3 + w * 0.4} -8 7 -3 Q11 5 7 12 Q0 17 -7 12 Z`), "#ff7a1a", { line: "#b32a12" }); ctx.fillStyle = "#ffe15a"; ctx.fill(svg(`M-3.6 12 Q-6 5 -1 1 Q${w * 0.4} -4 ${w * 0.5} -5 Q5 3 4 11 Q0 14 -3.6 12 Z`)); });
  stamp(sp, x, y, s);
}
function drawEnemy(e) {
  const x = sx(e.x), y = sy(e.y), r = e.radius, f = Math.cos(e.facing || 0);
  if (!e.vdir || Math.abs(f) > 0.18) e.vdir = f < 0 ? -1 : 1;
  const ice = e.stunT > 0, hit = e.hurt > 0, jx = ice ? Math.sin(VT * 50) * 0.8 : 0;
  if (e.isBoss) {
    groundShadow(x, y + r * 0.98, r * 1.25, 0.42);
    if (!hit && !ice) { ctx.save(); ctx.translate(x, y); drawBossSprite(e, r); ctx.restore(); }
    else {
      const S = Math.ceil(r * 4.4); let s = artCache.get("bossHit" + S); if (!s) { const c = document.createElement("canvas"); c.width = c.height = S * DPR; s = { c, w: S, h: S }; artCache.set("bossHit" + S, s); }
      const g = s.c.getContext("2d"); g.globalCompositeOperation = "source-over"; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, s.c.width, s.c.height); g.setTransform(DPR, 0, 0, DPR, s.c.width / 2, s.c.height / 2);
      paintInto(g, () => drawBossSprite(e, r)); g.globalCompositeOperation = "source-atop"; g.fillStyle = ice ? "rgba(150,230,255,.55)" : "rgba(255,255,255,.55)"; g.fillRect(-S / 2, -S / 2, S, S);
      stamp(s, x + jx, y, hit ? 1.025 : 1, hit ? 0.98 : 1);
    }
  } else {
    const d = CRITTERS[e.def.sprite], air = d.air || 0, spit = e.def.ranged && e.shootT < 0.35 ? 1 - e.shootT / 0.35 : 0;
    const idx = Math.floor((e.anim / d.period % 1) * d.frames), key = `c:${e.type}:${idx}:${e.vdir}`;
    let s = critterFrame(e.def.sprite, e.type, e.def.color, idx, e.vdir);
    if (hit) s = tinted(key + "|w", s, "#ffffff", 0.8); else if (ice) s = tinted(key + "|i", s, "#9fe8ff", 0.6); else if (e.slowT > 0) s = tinted(key + "|s", s, "#6fc8ff", 0.26);
    groundShadow(x, y + r * (0.92 + air * 0.6), r * (air ? 0.75 : 1.02), 0.34);
    if (e.def.bomber && e.hp < e.maxHp * 0.6) glowDot(x, y + r * 0.4, r * (1.5 + 0.3 * Math.sin(VT * 14)), "#ffb43d", 0.6);
    const pop = hit ? 0.13 : 0; stamp(s, x + jx, y - r * air * 0.3 + (pop + spit * 0.1) * r * 0.5, 1 + pop + spit * 0.12, 1 - pop * 0.8 - spit * 0.1);
    if (e.def.shield && e.shielded) {
      const R = r + 7, sh = bake("shield", 74, 74, () => { INK = 1.7; const p = new Path2D(); p.arc(0, 0, R + 4, -0.98, 0.98); p.quadraticCurveTo(R * 0.45, R * 0.75, Math.cos(0.9) * (R - 4), Math.sin(0.9) * (R - 4)); p.arc(0, 0, R - 4, 0.9, -0.9, true); p.closePath(); ink(p, "#8fd0f5", { sh: 1.8, hi: 1.4, line: "#1a2c55" }); stroke((() => { const q = new Path2D(); q.arc(0, 0, R + 1, -0.72, 0.72); return q; })(), "#e9fbff", 1.7); for (const a of [-0.78, 0, 0.78]) ink(ell(Math.cos(a) * R, Math.sin(a) * R, a ? 1.7 : 3), "#ffd45a", { lw: 0.9 }); });
      ctx.save(); ctx.translate(x, y); ctx.rotate(e.facing); stamp(sh, 0, 0); ctx.restore();
    }
  }
  if (ice) { INK = 1.5; ctx.save(); ctx.translate(x, y); ctx.globalAlpha = 0.5; const q = r * 1.12; ink(poly([[-q, r], [-q * 0.9, -r * 0.5], [-q * 0.2, -r * 1.15], [q * 0.7, -r * 0.85], [q, r]]), "#bff3ff", { line: "#4aa5d8", hi: 2 }); ctx.globalAlpha = 0.85; stroke(poly([[-q * 0.55, -r * 0.4], [-q * 0.2, -r * 0.8]], true), "#fff", 2); ctx.restore(); }
  if (e.burnT > 0) { const s = clamp(r / 24, 0.55, 1.15), w = e.isBoss ? 0.92 : 0.6; drawFlame(x - r * w, y + r * 0.35, s * 0.8, 0); drawFlame(x + r * w, y + r * 0.2, s, 1); drawFlame(x + (e.isBoss ? r * 0.5 : 0), y - r * 0.8, s * 0.75, 2); if (e.isBoss) drawFlame(x - r * 0.45, y + r * 0.85, s * 0.9, 3); }
  if (e.poisonT > 0) for (let i = 0; i < 4; i++) { const q = (VT * 0.9 + i * 0.27) % 1; ctx.globalAlpha = 1 - q; INK = 1; ink(ell(x + Math.sin(i * 2.3 + q * 4) * r * 0.7, y + r * 0.3 - q * r * 1.7, 2 + (i % 2) * 1.4), "#a6ff4a", { line: "#2f7a1c" }); } ctx.globalAlpha = 1;
  if (!e.isBoss && e.hp < e.maxHp) { const w = Math.max(24, r * 1.7), by = y - r * 1.25 - 11; ctx.fillStyle = "#14183a"; ctx.fill(rrect(x - w / 2 - 1.5, by - 1.5, w + 3, 7, 3.5)); const h = clamp(e.hp / e.maxHp, 0, 1); if (h > 0.02) { ctx.fillStyle = "#ff5a6b"; ctx.fill(rrect(x - w / 2, by, w * h, 4, 2)); ctx.fillStyle = "rgba(255,255,255,.45)"; ctx.fill(rrect(x - w / 2 + 1, by + 0.5, Math.max(1, w * h - 2), 1.3, 0.6)); } }
}

/* ---------------------------------------------------------------------------
   21g. SHOTS, PARTICLES, EFFECTS
   --------------------------------------------------------------------------- */
function drawEProj(p) {
  const x = sx(p.x), y = sy(p.y), big = p.r > 7, c = big ? "#ff4f7d" : "#c06bff", a = Math.atan2(p.vy, p.vx);
  const sp = bake("ep" + c, 52, 34, () => { INK = 1.6; const r = p.r; for (const [d, q] of [[15, 0.4], [9, 0.62]]) { ctx.fillStyle = alpha(c, 0.45); ctx.fill(ell(-d * r / 7, 0, r * q)); } ink(big ? ell(0, 0, r + 1) : scallop(0, 0, r + 0.6, r + 0.6, 7, 0.3), c, { line: "#3a0f45", sh: 1.6 }); ctx.fillStyle = "#fff3d6"; ctx.fill(ell(0, 0, r * 0.52)); });
  glowDot(x, y, p.r * 2.6, c, 0.5 + 0.15 * Math.sin(VT * 18 + p.x)); ctx.save(); ctx.translate(x, y); ctx.rotate(a); stamp(sp, 0, 0); ctx.restore();
}
function shotSprite(kind, col, r, n) {
  return bake(`shot${kind}${col}${r}:${n}`, 62, 34, () => {
    const dk = shade(col, 0.6), lt = tintc(col, 0.55); INK = 1.4;
    if (kind === "star") { drawStar(0, 0, r + 5, (r + 5) * 0.5, 5); const p = new Path2D(); for (let i = 0; i < 10; i++) { const q = (i % 2 ? 0.5 : 1) * (r + 4.5), a = i / 10 * TAU - Math.PI / 2; p[i ? "lineTo" : "moveTo"](Math.cos(a) * q, Math.sin(a) * q); } p.closePath(); ink(p, "#fff1a0", { line: "#3a56a8", sh: 1.6, dark: alpha(col, 0.9) }); }
    else if (kind === "spark") { ink(poly([[-17, 1], [-6, -6], [-5, -1], [7, -6], [5, -0.5], [17, 0], [4, 6], [5, 1.5], [-7, 6], [-6, 1.5]]), "#fff8b8", { line: "#2f6fb8" }); }
    else if (kind === "snow") { ink(poly([[-13, 0], [-3, -5.5], [12, 0], [-3, 5.5]]), "#dffaff", { line: "#2f86b8", sh: 1.8, dark: alpha(col, 0.8) }); stroke(svg("M-8 0 L8 0"), "#fff", 1.3); }
    else if (kind === "ember") { const w = n * 2 - 2; ink(svg(`M9 0 Q8 8 -1 7 Q-9 7 -18 ${w} Q-11 1 -14 -4 Q-7 -3 -4 -7 Q8 -8 9 0 Z`), col, { line: "#8a1c12" }); ctx.fillStyle = "#ffd84a"; ctx.fill(ell(1, 0, 6.2, 4.6)); ctx.fillStyle = "#fffbe0"; ctx.fill(ell(3, -0.4, 3, 2.4)); }
    else if (kind === "bubble") { ink(ell(0, 0, r + 1.5), alpha(col, 0.75), { line: dk, sh: 1.8 }); ctx.fillStyle = "#fff"; ctx.fill(ell(-2.4, -2.8, 2, 1.3, -0.6)); ink(ell(-10, 2 + n, 2.6), col, { line: dk, lw: 1 }); ink(ell(-15, -2 - n, 1.7), col, { line: dk, lw: 0.9 }); }
    else if (kind === "blob") { ink(svg("M9 0 Q9 8 0 8 Q-8 8 -10 2 Q-15 4 -18 1 Q-14 -1 -10 -3 Q-7 -8 0 -8 Q9 -8 9 0 Z"), col, { line: "#8a4a10", sh: 2, hi: 1.4 }); ctx.fillStyle = "#fff6c8"; ctx.fill(ell(1, -3.6, 3, 1.5, -0.2)); }
    else if (kind === "beam") { ink(rrect(-22, -r * 0.62, 38, r * 1.24, r * 0.6), col, { line: dk }); ctx.fillStyle = lt; ctx.fill(rrect(-16, -r * 0.3, 31, r * 0.6, 2)); ctx.fillStyle = "#fff"; ctx.fill(rrect(-4, -r * 0.16, 18, r * 0.32, 1)); }
    else if (kind === "rainbow") { const hs = ["#ff6b8b", "#ffb03d", "#ffe95a", "#5fe08a", "#5ab8ff", "#b57bff"]; ink(svg("M10 0 Q9 7 0 7 Q-10 6 -20 0 Q-10 -6 0 -7 Q9 -7 10 0 Z"), "#ffffff", { line: "#6a2f7d" }); ctx.save(); ctx.clip(svg("M10 0 Q9 7 0 7 Q-10 6 -20 0 Q-10 -6 0 -7 Q9 -7 10 0 Z")); for (let i = 0; i < 6; i++) { ctx.fillStyle = hs[(i + n) % 6]; ctx.fillRect(10 - (i + 1) * 5.2, -9, 5.4, 18); } ctx.restore(); ctx.fillStyle = "rgba(255,255,255,.8)"; ctx.fill(ell(3, -2.8, 3.4, 1.5)); }
    else { const b = kind === "dark" ? "#4b4266" : col; ink(svg(`M${r + 3} 0 Q${r + 2} ${r + 0.5} 0 ${r} Q-9 ${r * 0.8} -20 0 Q-9 ${-r * 0.8} 0 ${-r} Q${r + 2} ${-r - 0.5} ${r + 3} 0 Z`), b, { line: shade(b, 0.62), sh: 1.7 }); ctx.fillStyle = kind === "dark" ? "#a58be0" : "#ffffff"; ctx.fill(ell(1.5, -r * 0.36, r * 0.52, r * 0.24, -0.1)); ctx.fill(ell(-6, -0.6, 2.2, 0.9)); }
  });
}
function drawPProj(p) {
  const k = p.wt.particle, n = k === "rainbow" ? Math.floor(VT * 14) % 6 : k === "ember" || k === "bubble" ? Math.floor(VT * 10) % 3 : 0;
  ctx.save(); ctx.translate(sx(p.x), sy(p.y)); if (k !== "stream" && k !== "dark") glowDot(0, 0, 20, p.wt.color, 0.45);
  ctx.rotate(k === "star" ? VT * 9 : Math.atan2(p.vy, p.vx)); stamp(shotSprite(k, p.wt.color, p.r, n), 0, 0); ctx.restore();
}
const RAINBOW = ["#ff6b8b", "#ffb03d", "#ffe95a", "#5fe08a", "#5ab8ff", "#b57bff"];
function drawParticle(p) {
  const a = clamp(p.life / p.max, 0, 1), x = sx(p.x), y = sy(p.y); let c = p.c, r = p.r * (0.35 + 0.65 * a);
  if (p.kind === "ember") c = a > 0.6 ? "#ffe15a" : a > 0.3 ? c : "#8a3a3a"; else if (p.kind === "rainbow") c = RAINBOW[(p.x | 0) % 6 < 0 ? 0 : (p.x | 0) % 6]; else if (p.kind === "dark") c = "#5b5078";
  ctx.globalAlpha = Math.min(1, a * 1.5);
  if (p.kind === "puff") { ctx.globalAlpha = a * 0.75; ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, p.r * (1.5 - a * 0.7), 0, TAU); ctx.fill(); ctx.globalAlpha = 1; return; }
  if (p.kind === "bubble") { ctx.strokeStyle = c; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, r + 1, 0, TAU); ctx.stroke(); }
  else if (p.kind === "star" || p.kind === "snow") { ctx.fillStyle = p.kind === "star" ? "#fff1a0" : "#e6fbff"; drawStar(x, y, r + 2, (r + 2) * 0.3, p.kind === "star" ? 5 : 4); ctx.fill(); }
  else { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); if (r > 1.6) { ctx.fillStyle = "rgba(255,255,255,.7)"; ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.34, 0, TAU); ctx.fill(); } }
  ctx.globalAlpha = 1;
}
function addSplat(x, y, c, r) { splats.push({ x, y, c, r, v: randInt(0, 2), life: 2.6 }); if (splats.length > 46) splats.shift(); }
function drawSplat(s) {
  const sp = bake("splat" + s.c + s.v, 52, 36, () => { const R = rngFrom(s.v * 97 + 5); ctx.fillStyle = shade(s.c, 0.1); ctx.fill(scallop(0, 0, 13, 8, 7 + s.v, 0.4, s.v)); for (let i = 0; i < 6; i++) { const a = R() * TAU, d = 17 + R() * 6; ctx.fill(ell(Math.cos(a) * d, Math.sin(a) * d * 0.62, 1.4 + R() * 1.6, 1.2 + R())); } ctx.fillStyle = alpha(tintc(s.c, 0.5), 0.8); ctx.fill(ell(-4, -2.5, 4.5, 1.7, -0.2)); });
  ctx.globalAlpha = Math.min(1, s.life) * 0.5; stamp(sp, sx(s.x), sy(s.y), s.r); ctx.globalAlpha = 1;
}
function drawFx() {
  for (const e of fx) {
    const a = clamp(e.life / e.max, 0, 1), q = 1 - a;
    if (e.kind === "boom") {
      const x = sx(e.x), y = sy(e.y); ctx.globalAlpha = a * 0.32; ctx.fillStyle = e.c; ctx.beginPath(); ctx.arc(x, y, e.r, 0, TAU); ctx.fill();
      ctx.globalAlpha = a; ctx.strokeStyle = e.c; ctx.lineWidth = 3 + 10 * a; ctx.beginPath(); ctx.arc(x, y, e.r, 0, TAU); ctx.stroke(); ctx.strokeStyle = "#fff"; ctx.lineWidth = 1 + 3 * a; ctx.beginPath(); ctx.arc(x, y, Math.max(0, e.r - 3), 0, TAU); ctx.stroke();
      for (let i = 0; i < 10; i++) { const w = i / 10 * TAU + e.x, d = e.r * (0.72 + (i % 3) * 0.2); ctx.fillStyle = i % 2 ? e.c : "#fff"; ctx.beginPath(); ctx.arc(x + Math.cos(w) * d, y + Math.sin(w) * d, (2 + e.maxR * 0.035) * a, 0, TAU); ctx.fill(); } ctx.globalAlpha = 1;
    } else if (e.kind === "arc") {
      const n = 6, pts = []; for (let i = 0; i <= n; i++) { const m = i && i < n ? 9 : 0; pts.push([sx(e.x1 + (e.x2 - e.x1) * i / n) + rand(-m, m), sy(e.y1 + (e.y2 - e.y1) * i / n) + rand(-m, m)]); }
      const p = poly(pts, true); ctx.globalAlpha = a; stroke(p, "#3f8fff", 7); stroke(p, "#ffe95a", 4); stroke(p, "#fff", 1.8); ctx.globalAlpha = 1; glowDot(sx(e.x2), sy(e.y2), 26, "#9fe0ff", a);
    } else if (e.kind === "pop") { // the body bursts into a white silhouette that splashes away
      ctx.globalAlpha = a; stamp(e.s, sx(e.x), sy(e.y) + e.r * q * 0.5, 1 + q * 0.75, 1 - q * 0.6); ctx.strokeStyle = "#fff"; ctx.lineWidth = 3.5 * a; ctx.beginPath(); ctx.arc(sx(e.x), sy(e.y), e.r * (0.8 + q * 1.3), 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;
    }
  }
  for (const e of fx) if (e.kind === "text") {
    const a = clamp(e.life / e.max, 0, 1), age = e.max - e.life, k = age < 0.14 ? 0.5 + age / 0.14 * 0.7 : Math.max(1, 1.2 - (age - 0.14) * 1.6);
    ctx.save(); ctx.globalAlpha = Math.min(1, a * 2.4); ctx.font = `700 16px ${FONT_UI}`; const w = ctx.measureText(e.text).width / 2 + 8; ctx.translate(clamp(sx(e.x), Math.min(w, W / 2), Math.max(W - w, W / 2)), sy(e.y)); ctx.scale(k, k); inkText(e.text, 0, 0, 16, e.c === "#888" ? "#cfc6ee" : tintc(e.c, 0.18), { lw: 4.5 }); ctx.restore();
  }
}
function drawStar(cx, cy, outer, inner, pts) { ctx.beginPath(); for (let i = 0; i < pts * 2; i++) { const rr = i % 2 ? inner : outer; const a = i / (pts * 2) * 6.28 - Math.PI / 2; ctx[i ? "lineTo" : "moveTo"](cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } ctx.closePath(); }

/* ---------------------------------------------------------------------------
   21h. CANVAS HUD
   --------------------------------------------------------------------------- */
function drawBossBar(b) {
  const w = Math.min(W * 0.74, 520), x = (W - w) / 2, y = 146, h = 14, k = clamp(b.hp / b.maxHp, 0, 1);
  b.lag = b.lag === undefined ? k : Math.max(k, b.lag - 0.004); INK = 2;
  ink(rrect(x - 3, y - 3, w + 6, h + 6, 10), "#24365f", { line: "#101a38" }); ctx.fillStyle = "#101a38"; ctx.fill(rrect(x, y, w, h, 7));
  ctx.save(); ctx.clip(rrect(x, y, w, h, 7)); ctx.fillStyle = "#ffe08a"; ctx.fillRect(x, y, w * b.lag, h); ctx.fillStyle = "#ff4f6b"; ctx.fillRect(x, y, w * k, h); ctx.fillStyle = "rgba(255,255,255,.4)"; ctx.fillRect(x, y + 2, w * k, 3.4); ctx.fillStyle = "rgba(80,0,40,.3)"; ctx.fillRect(x, y + h - 4, w * k, 4); ctx.restore();
  ctx.fillStyle = "rgba(16,26,56,.55)"; for (let i = 1; i < 4; i++) ctx.fillRect(x + w * i / 4 - 1, y, 2, h);
  inkText(b.name.toUpperCase(), W / 2, y - 9, 19, "#fff3d0", { big: true, weight: 400, lw: 5 });
}
function drawMinimap() {
  const S = 104, x0 = (W - S) / 2, y0 = 10, k = S / WORLD.w;
  const base = bake("minimap", S, S, () => { ctx.save(); ctx.clip(rrect(-S / 2, -S / 2, S, S, 14)); ctx.fillStyle = PAL.base; ctx.fillRect(-S / 2, -S / 2, S, S); ctx.translate(-S / 2, -S / 2); ctx.scale(k, k); for (const p of terra.patches) { ctx.fillStyle = PAL[p.c]; ctx.globalAlpha = 0.7; ctx.fill(p.p); } ctx.globalAlpha = 1; ctx.strokeStyle = PAL.path; ctx.lineWidth = 62; for (const p of terra.paths) ctx.stroke(p); ctx.restore(); });
  INK = 2.4; ink(rrect(x0, y0, S, S, 14), "#24365f", { line: "#101a38" }); ctx.globalAlpha = 0.92; stamp(base, x0 + S / 2, y0 + S / 2); ctx.globalAlpha = 1;
  ctx.save(); ctx.clip(rrect(x0, y0, S, S, 14));
  const dot = (x, y, r, c) => { ctx.fillStyle = "#101a38"; ctx.beginPath(); ctx.arc(x0 + x * k, y0 + y * k, r + 1.1, 0, TAU); ctx.fill(); ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x0 + x * k, y0 + y * k, r, 0, TAU); ctx.fill(); };
  for (const p of pools) dot(p.x, p.y, 3.9, p.empty ? "#6d5b4a" : waterColorHex(p.color));
  ctx.fillStyle = "#ff4f5f"; for (const e of enemies) if (!e.isBoss) { ctx.beginPath(); ctx.arc(x0 + e.x * k, y0 + e.y * k, 1.5, 0, TAU); ctx.fill(); }
  for (const c of chests) { const wt = c.requiredType && WATER_TYPES[c.requiredType]; INK = 1; ink(rrect(x0 + c.x * k - 2.4, y0 + c.y * k - 2, 4.8, 4, 1), wt ? wt.color : "#ffd24a", { line: "#101a38" }); }
  for (const e of enemies) if (e.isBoss) dot(e.x, e.y, 3.4 + Math.sin(VT * 6) * 0.7, "#ff2f55");
  ctx.strokeStyle = "rgba(255,255,255,.55)"; ctx.lineWidth = 1.2; ctx.stroke(rrect(x0 + cam.x * k, y0 + cam.y * k, W * k, H * k, 2));
  dot(player.x, player.y, 2.6, "#ffd83d"); ctx.restore();
  stroke(rrect(x0 + 1.2, y0 + 1.2, S - 2.4, S - 2.4, 12.8), "rgba(255,255,255,.35)", 1.6);
}

/* ---------------------------------------------------------------------------
   21i. FRAME
   --------------------------------------------------------------------------- */
function drawScene() {
  drawGround(); drawWorldEdge();
  for (const p of pools) drawPool(p);
  for (const s of splats) if (onScreen(s.x, s.y, 40)) drawSplat(s);
  const tall = [];
  for (const d of decos) if (onScreen(d.x, d.y, 100)) { if (TALL.has(d.kind)) tall.push([d.y + 8 * d.s, drawDeco, d]); else drawDeco(d); }
  for (const g of gems) if (onScreen(g.x, g.y)) drawGem(g);
  for (const c of chests) if (onScreen(c.x, c.y)) tall.push([c.y + 12, drawChest, c]);
  for (const h of heartDrops) if (onScreen(h.x, h.y)) drawHeartDrop(h);
  for (const e of enemies) if (onScreen(e.x, e.y, e.radius * 2 + 30)) tall.push([e.y + e.radius * 0.85, drawEnemy, e]);
  if (player && G.state !== "menu") tall.push([player.y + 15, drawPlayer, player]);
  tall.sort((a, b) => a[0] - b[0]); for (const q of tall) q[1](q[2]); // whoever stands lower is in front
}
function render() {
  ctx.clearRect(0, 0, W, H); ctx.save();
  if (G.shake > 0) ctx.translate(rand(-G.shake, G.shake), rand(-G.shake, G.shake));
  drawScene();
  for (const p of particles) if (onScreen(p.x, p.y, 20)) drawParticle(p);
  for (const p of eProj) if (onScreen(p.x, p.y)) drawEProj(p);
  for (const p of pProj) if (onScreen(p.x, p.y)) drawPProj(p);
  drawFx(); drawAir(); ctx.restore(); drawVignette();
  const boss = enemies.find(e => e.isBoss); if (boss) drawBossBar(boss);
  drawMinimap();
  if (player.hurtFlash > 0) { const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.hypot(W, H) * 0.55); g.addColorStop(0, "rgba(255,40,70,0)"); g.addColorStop(1, `rgba(255,40,70,${player.hurtFlash * 1.5})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
}
// title screen: the real world drifting by, the cast on stage
const CAST = [["slime", -118, 20, 1], ["bat", -96, -92, 1], ["mushroom", 112, 30, -1], ["spider", 74, 62, -1], ["toad", -62, 66, 1], ["blobling", 128, -40, -1], ["bat", 62, -104, -1]];
function renderMenu() {
  ctx.clearRect(0, 0, W, H); const p = pools[3], saved = enemies; enemies = [];
  cam.x = clamp(p.x - W / 2 - Math.min(W * 0.3, 150) + Math.sin(VT * 0.12) * 120, 0, Math.max(0, WORLD.w - W)); cam.y = clamp(p.y - H * 0.3 + Math.cos(VT * 0.1) * 26, 0, Math.max(0, WORLD.h - H));
  drawScene(); drawAir(); drawVignette(); enemies = saved;
  const side = H < 520 && W > H, cx = W * (side ? 0.72 : 0.5); let z = clamp(Math.min(W / 330, H / 560), 0.8, 1.9), cy = H * 0.5; // on a sideways phone the cast steps aside
  if (!side) { // upright: the cast fits between the tagline and PLAY, whatever the system font size
    const box = id => document.querySelector(id).getBoundingClientRect(), top = Math.max(box("#game-title").bottom, box(".tagline").bottom), bot = box("#play-btn").top;
    z = clamp((bot - top) / 226, 0.6, z); cy = clamp(H * 0.54, top + 130 * z, Math.max(top + 130 * z, bot - 94 * z));
  }
  for (const [k, dx, dy, dir] of CAST) {
    const e = ENEMY_TYPES[k], d = CRITTERS[e.sprite], r = e.radius, x = cx + dx * z, y = cy + dy * z + (d.air ? Math.sin(VT * 2 + dx) * 6 : 0), q = z * 1.25;
    groundShadow(x, y + r * q * (d.air ? 1.9 : 0.95), r * q * (d.air ? 0.7 : 1), 0.32); stamp(critterFrame(e.sprite, k, e.color, Math.floor(((VT / d.period + dx * 0.01 + 9) % 1) * d.frames), dir, 2), x, y, q);
  }
  groundShadow(cx, cy + 17 * z * 2.7, 16 * z * 2.7, 0.4); ctx.save(); ctx.translate(cx, cy); ctx.scale(z * 2.7, z * 2.7);
  const n = ["blue", "purple", "green", "yellow", "red"], bl = []; for (let i = 0; i < 9; i++) bl.push({ type: n[Math.floor(i / 2)], amt: 1 });
  drawHero({ fx: 0.45 + Math.sin(VT * 0.7) * 0.2, fy: 0.85, aim: 0.12 + Math.sin(VT * 0.9) * 0.12, walk: 0, moving: false, blocks: bl, cap: 12, rec: 0 }); ctx.restore();
}

/* ===========================================================================
   22. MAIN LOOP
   =========================================================================== */
let lastT = performance.now();
let rafId = 0;
function loop(now) {
  rafId = requestAnimationFrame(loop);
  let dt = (now - lastT) / 1000; lastT = now;
  if (dt > 0.05) dt = 0.05;
  VT += dt;
  if (G.state === "playing") update(dt);
  else if (G.state === "bosswarn") { updateParticles(dt); updateFx(dt); }
  else if (G.state === "book") { /* paused — no update */ }
  if (G.state === "menu") renderMenu(); else render();
}

/* ===========================================================================
   23. WIRE UP UI
   =========================================================================== */
document.getElementById("play-btn").onclick = () => { if (!actx) beep(440, 0.05); startGame(); };
document.getElementById("restart-btn").onclick = () => { startGame(); };
for (const el of document.querySelectorAll("[data-icon]")) el.innerHTML = icon(el.dataset.icon) + el.innerHTML;
document.getElementById("book-icon").onclick = toggleBook;
document.getElementById("book-close").onclick = toggleBook;
document.getElementById("book-overlay").onclick = e => { if (e.target === document.getElementById("book-overlay")) toggleBook(); };
document.getElementById("switch-tank-btn").onclick = switchTank;
document.getElementById("tab-cookbook").onclick = () => setTab("cookbook");
document.getElementById("tab-monstro").onclick = () => setTab("monstro");
document.getElementById("card-ok").onclick = confirmCard;
document.getElementById("dodge-btn").onclick = doDodge;

const pumpBtn = document.getElementById("pump-btn");
pumpBtn.addEventListener("pointerdown", e => { e.preventDefault(); pumpHeld = true; }, { passive: false });
pumpBtn.addEventListener("pointerup", () => { pumpHeld = false; });
pumpBtn.addEventListener("pointerleave", () => { pumpHeld = false; });
pumpBtn.addEventListener("pointercancel", () => { pumpHeld = false; });

document.getElementById("best-score").textContent = "Best: Wave " + G.bestWave;

// hidden debug hook (?debug in the URL): read/poke live state from the console
if (new URLSearchParams(location.search).has("debug")) {
  window.__aqua = { get enemies() { return enemies; }, get player() { return player; }, get G() { return G; }, art: { BOSS_ART, CRITTERS, monsterArt }, spawnBoss, spawnEnemy, spawnChest, spawnColoredChest, get tank() { return activeTank(); } };
}

setupWorld();
if (document.fonts) for (const f of ['700 16px "Aqua UI"', '400 16px "Aqua Title"']) document.fonts.load(f).catch(() => {});
rafId = requestAnimationFrame(loop);
})();
