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
  { key: "purple", pair: ["blue", "red"], name: "Purple Water", icon: "🟪",
    output: { key: "purple", name: "Purple Water", color: "#a04dff", particle: "stream",
      damageMult: 1.15, fx: { slow: 0.6, slowDur: 1.4, knockback: 120 }, desc: "Slowing spray that shoves enemies back." } },
  { key: "storm", pair: ["blue", "yellow"], name: "Storm Water", icon: "⚡",
    output: { key: "storm", name: "Storm Water", color: "#caf0ff", particle: "spark",
      damageMult: 1.05, fx: { chain: 3, chainRange: 150, chainDmg: 0.5 }, desc: "Chain lightning arcs between nearby enemies." } },
  { key: "deepblue", pair: ["blue", "green"], name: "Deep Blue Water", icon: "🔷",
    output: { key: "deepblue", name: "Deep Blue Water", color: "#1e7bff", particle: "beam",
      damageMult: 1.25, fx: { pierce: true }, desc: "Abyssal high-pressure jet — shots pierce through every enemy." } },
  { key: "frost", pair: ["blue", "white"], name: "Frost Water", icon: "❄️",
    output: { key: "frost", name: "Frost Water", color: "#7fe9ff", particle: "snow",
      damageMult: 1.0, fx: { slow: 0.25, slowDur: 2, freezeChance: 0.25, freezeDur: 1.1, armorWhileActive: 0.2 }, desc: "Deep slow, a chance to freeze — and an icy shield (-20% damage taken)." } },
  { key: "sunfire", pair: ["red", "yellow"], name: "Sunfire Water", icon: "💥",
    output: { key: "sunfire", name: "Sunfire Water", color: "#ff7a1a", particle: "ember",
      damageMult: 1.1, fx: { splash: 70, splashFactor: 0.6 }, desc: "Explosive splash damage around each hit." } },
  { key: "rose", pair: ["red", "green"], name: "Prismatic Rose", icon: "🌈",
    output: { key: "rose", name: "Prismatic Rose", color: "#ff8df0", particle: "rainbow",
      damageMult: 1.4, fx: { rainbow: true }, desc: "Red petals, green stem. Chaotic: a random effect on every hit, high damage." } },
  { key: "crimson", pair: ["red", "white"], name: "Crimson Water", icon: "🔥",
    output: { key: "crimson", name: "Crimson Water", color: "#ff2d2d", particle: "ember",
      damageMult: 1.15, fx: { burnDps: 26, burnDur: 3 }, desc: "White-hot: sets enemies ablaze with burn damage over time." } },
  { key: "amber", pair: ["yellow", "green"], name: "Amber Honey", icon: "🍯",
    output: { key: "amber", name: "Amber Honey", color: "#ffb23a", particle: "blob",
      damageMult: 1.0, fx: { knockback: 80, slow: 0.45, slowDur: 1.6, healOnHit: 1.2 }, desc: "Sticky sap: slows, shoves — and heals you a little on every hit." } },
  { key: "starlight", pair: ["yellow", "white"], name: "Starlight Water", icon: "⭐",
    output: { key: "starlight", name: "Starlight Water", color: "#9ed0ff", particle: "star",
      damageMult: 1.1, fx: { homing: true, xpMult: 1.4 }, desc: "Lucky homing stars — +40% XP from kills while equipped." } },
  { key: "toxic", pair: ["green", "white"], name: "Toxic Water", icon: "☣️",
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
  bat:      { name: "Cave Bat", sprite: "bat", hp: 18, speed: 46, dmg: 7, radius: 13, xp: 4, color: "#7a6a9a",
    weak: ["blue", "frost", "storm"], resist: ["crimson"],
    notes: "Fragile but flutters in swarms. Cold water wrecks it." },
  slime:    { name: "Bog Slime", sprite: "slime", hp: 130, speed: 24, dmg: 16, radius: 26, xp: 15, color: "#4fa05a", contactDot: true,
    weak: ["crimson", "sunfire"], resist: ["blue", "black"],
    notes: "Slow, fat, heavy hitter. Burn it — water just splashes off." },
  mushroom: { name: "Spore Cap", sprite: "mushroom", hp: 32, speed: 22, dmg: 9, radius: 16, xp: 11, color: "#c0739a", ranged: true,
    weak: ["storm", "starlight"], resist: ["purple"],
    notes: "Roots in place and spits spore clouds. Zap it from afar." },
  blobling: { name: "Blobling", sprite: "slimelet", hp: 54, speed: 34, dmg: 10, radius: 18, xp: 9, color: "#46e07a", splits: true,
    weak: ["purple", "sunfire"], resist: ["toxic"],
    notes: "Splits into two shardlings when popped. Splash is ideal." },
  knight:   { name: "Husk Knight", sprite: "knight", hp: 80, speed: 28, dmg: 12, radius: 18, xp: 13, color: "#9aa6bc", shield: true,
    weak: ["deepblue", "storm"], resist: ["frontal"],
    notes: "Shielded from the FRONT. Flank it, pierce its guard — or SHATTER the shield with Black Water." },
  spider:   { name: "Dusk Spider", sprite: "spider", hp: 24, speed: 78, dmg: 13, radius: 13, xp: 10, color: "#3a2f44", speeder: true,
    weak: ["frost", "amber", "toxic"], resist: ["yellow"],
    notes: "The quick one — scuttles fast and bites hard. Slow it." },
  toad:     { name: "Bloat Toad", sprite: "toad", hp: 42, speed: 38, dmg: 6, radius: 17, xp: 12, color: "#8a9a3a", bomber: true,
    weak: ["frost", "blue"], resist: ["crimson", "sunfire"],
    notes: "Bursts in a wide blast on death. Freeze it before it pops." },
  shardling:{ name: "Shardling", sprite: "slimelet", hp: 16, speed: 50, dmg: 6, radius: 10, xp: 3, color: "#9af0b8", hidden: true, notes: "" },
};

const BOSS_TYPES = [
  { name: "Tide Warden", sprite: "warden", hp: 1400, speed: 26, dmg: 24, radius: 54, xp: 220, color: "#2a6fb0",
    weak: ["crimson"], resist: ["blue"], pattern: "spread", notes: "Ancient guardian. Boil it alive with Crimson Water." },
  { name: "Bismuth Golem", sprite: "golem", hp: 2200, speed: 22, dmg: 30, radius: 62, xp: 300, color: "#7a6fa0",
    weak: ["black"], resist: ["frost", "blue"], pattern: "charge", notes: "Crystalline titan. ONLY Black Water shatters its lattice." },
  { name: "Voidmaw", sprite: "void", hp: 1900, speed: 28, dmg: 26, radius: 56, xp: 280, color: "#3a2a4a",
    weak: ["black"], resist: ["toxic", "purple"], pattern: "radial", notes: "A hungry rift. Feed it the void — Black Water undoes it." },
  { name: "Prism Moth", sprite: "moth", hp: 2600, speed: 30, dmg: 28, radius: 58, xp: 340, color: "#c04dd0",
    weak: ["rose"], resist: ["red", "yellow"], pattern: "orbs", notes: "Refracts all light. Only Prismatic Rose can wound her." },
  { name: "Magma Shell", sprite: "shell", hp: 3000, speed: 20, dmg: 32, radius: 60, xp: 400, color: "#d1552a",
    weak: ["frost"], resist: ["crimson", "sunfire"], pattern: "spiral", notes: "A molten fortress spitting spirals of fire. Quench it with Frost Water." },
  { name: "Rot Queen", sprite: "queen", hp: 3400, speed: 30, dmg: 30, radius: 58, xp: 440, color: "#7a9a2e",
    weak: ["crimson"], resist: ["toxic", "amber"], pattern: "summon", notes: "Mother of the bog — endless brood. Burn her before it drowns you." },
  { name: "Gale Reaper", sprite: "reaper", hp: 3800, speed: 42, dmg: 34, radius: 52, xp: 480, color: "#8fb7d1",
    weak: ["amber"], resist: ["storm", "blue"], pattern: "charge", notes: "Rides the wind in murderous dashes. Glue it down with Amber Honey." },
  { name: "Pale Sovereign", sprite: "sovereign", hp: 4400, speed: 26, dmg: 36, radius: 64, xp: 540, color: "#e8e2f4",
    weak: ["rose"], resist: ["white", "starlight"], pattern: "radial", notes: "Colorless majesty. Only the Prismatic Rose offends its purity." },
];

// ---- Enhancements (>=15) ----
const ENHANCEMENTS = [
  { id: "dmg", cat: "off", icon: "💧", name: "Pressure Boost", desc: "+20% water damage", apply: p => { p.damageMult *= 1.2; } },
  { id: "firerate", cat: "off", icon: "🌀", name: "Rapid Fire", desc: "+22% fire rate (uses more water)", apply: p => { p.fireRateMult *= 1.22; } },
  { id: "spread", cat: "off", icon: "🔱", name: "Spread Shot", desc: "+1 projectile per shot", apply: p => { p.spread += 1; }, max: 4 },
  { id: "splash", cat: "off", icon: "💢", name: "Splash Tip", desc: "Shots splash on impact", apply: p => { p.splashBonus += 45; }, max: 3 },
  { id: "range", cat: "off", icon: "📏", name: "Long Range", desc: "+30% projectile range & speed", apply: p => { p.rangeMult *= 1.3; } },
  { id: "maxhp", cat: "def", icon: "❤️", name: "Reinforced Hull", desc: "+1 max heart (and heal)", apply: p => { p.maxHp += 20; p.hp += 20; } },
  { id: "regen", cat: "def", icon: "➕", name: "Self-Repair", desc: "+1.5 HP/sec regeneration", apply: p => { p.hpRegen += 1.5; } },
  { id: "armor", cat: "def", icon: "🛡️", name: "Plating", desc: "+12% damage reduction", apply: p => { p.damageReduction = Math.min(0.7, p.damageReduction + 0.12); }, max: 5 },
  { id: "dodge", cat: "def", icon: "💨", name: "Dash Boots", desc: "Unlock dash / shorten cooldown", apply: p => { if (!p.canDodge) p.canDodge = true; else p.dodgeCd = Math.max(1.2, p.dodgeCd - 0.6); } },
  { id: "magnet", cat: "util", icon: "🧲", name: "Gem Magnet", desc: "+50% XP gem pickup range", apply: p => { p.pickupRadius *= 1.5; } },
  { id: "pumpeff", cat: "util", icon: "⛽", name: "Pump Efficiency", desc: "Pump faster (fewer clicks per block)", apply: p => { p.pumpInterval = Math.max(0.1, p.pumpInterval - 0.06); }, max: 4 },
  { id: "extratank", cat: "util", icon: "🛢️", name: "Extra Tank", desc: "Add a second/third water tank", apply: p => { if (p.tanks.length < 3) p.tanks.push(makeTank(p.tankCap)); }, avail: p => p.tanks.length < 3 },
  { id: "poolvol", cat: "util", icon: "🌊", name: "Deeper Ponds", desc: "+35% pond volume", apply: p => { p.poolVolMult *= 1.35; pools.forEach(pl => { pl.max = Math.ceil(pl.baseMax * p.poolVolMult); }); } },
  { id: "bigtank", cat: "util", icon: "📦", name: "Bigger Tanks", desc: "+2 block capacity per tank", apply: p => { p.tankCap += 2; p.tanks.forEach(t => { t.cap = p.tankCap; }); }, max: 3 },
  { id: "unlockcolor", cat: "util", icon: "🎨", name: "New Pigment", desc: "Unlock a new water color", weight: 3, apply: p => { const n = nextUnlockableColor(p); if (n) p.colors.push(n); }, avail: p => nextUnlockableColor(p) !== null },
  { id: "raincd", cat: "util", icon: "🌧️", name: "Rain Caller", desc: "-30% pond refill cooldown", apply: p => { p.rainCdMult *= 0.7; }, max: 3 },
  { id: "autoscan", cat: "util", icon: "🔍", name: "Field Scanner", desc: "Reveal a random monster entry", apply: () => { revealRandomMonster(); }, avail: () => Object.keys(ENEMY_TYPES).some(k => !ENEMY_TYPES[k].hidden && !monstro.has(k)) || BOSS_TYPES.some(b => !monstroBoss.has(b.name)) },
  { id: "lucky", cat: "util", icon: "🍀", name: "Lucky Drops", desc: "+12% loot chest drop chance", apply: p => { p.luckyDrops += 0.12; }, max: 4 },
  { id: "speed", cat: "util", icon: "👟", name: "Swift Feet", desc: "+10% movement speed", apply: p => { p.speed *= 1.1; }, max: 4 },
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
  // scattered decorations (consistent for the session)
  decos = [];
  const kinds = ["flower", "flower", "rock", "bush", "tuft", "tuft", "tree"];
  for (let i = 0; i < 420; i++) {
    const x = rand(40, WORLD.w - 40), y = rand(40, WORLD.h - 40);
    // keep decorations out of ponds
    if (pools.some(p => dist(x, y, p.x, p.y) < p.r + 30)) continue;
    decos.push({ x, y, kind: pick(kinds), s: rand(0.7, 1.4), h: Math.random() * 6.28 });
  }
  // reeds and pebbles dress every pond bank
  for (const p of pools) {
    for (let i = 0; i < 8; i++) {
      const a = rand(0, 6.28), rr = p.r + rand(22, 40);
      decos.push({ x: p.x + Math.cos(a) * rr, y: p.y + Math.sin(a) * rr,
        kind: pick(["reed", "reed", "reed", "stone", "stone", "tuft"]), s: rand(0.8, 1.3), h: rand(0, 6.28) });
    }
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
  if (player.dashTimer > 0) { player.dashTimer -= dt; player.x += player.dashVX * dt; player.y += player.dashVY * dt; }
  else if (!pumpingNow) {
    let mx = moveDirX(), my = moveDirY();
    const m = Math.hypot(mx, my);
    if (m > 1) { mx /= m; my /= m; }
    player.x += mx * player.speed * dt; player.y += my * player.speed * dt;
    if (m > 0.05) { player.walk += dt * 10; player.face = Math.atan2(my, mx); movedThisFrame = true; }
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
    if (dead) pProj.splice(i, 1);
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
    flashText(player.x, player.y - 38, "LEVEL UP!", "#ffd24a");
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
  flashText(c.x, c.y - 20, "LOOT!", "#ffd24a");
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
  flashText(c.x, c.y - 26, "RARE LOOT!", col);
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
    const div = document.createElement("div"); div.className = "card";
    const catName = e.cat === "off" ? "OFFENSE" : e.cat === "def" ? "DEFENSE" : "UTILITY";
    div.innerHTML = `<div class="card-icon">${e.icon}</div><div class="card-cat ${e.cat}">${catName}</div><div class="card-name">${e.name}</div><div class="card-desc">${e.desc}</div>`;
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
  for (const c of allCards) { c.className = c === el ? "card selected" : "card dimmed"; }
  document.getElementById("card-confirm-name").textContent = enh.icon + " " + enh.name;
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
  for (const c of allCards) c.className = "card";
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

function buildTankUI() {
  const wrap = document.getElementById("tanks"); wrap.innerHTML = "";
  player.tanks.forEach((t, ti) => {
    const tank = document.createElement("div"); tank.className = "tank" + (ti === player.active ? " active" : "");
    tank.onclick = () => { player.active = ti; buildTankUI(); };
    const label = document.createElement("div"); label.className = "tank-label"; label.textContent = "T" + (ti + 1);
    const blocksEl = document.createElement("div"); blocksEl.className = "tank-blocks";
    for (let i = 0; i < t.cap; i++) {
      const cell = document.createElement("div"); cell.className = "tank-cell"; const b = t.blocks[i];
      if (b) { cell.classList.add("filled"); cell.style.background = (COLORS[b.type] && COLORS[b.type].hex) || (WATER_TYPES[b.type] && WATER_TYPES[b.type].color) || "#888"; if (i === 0 && b.amt < 1) cell.style.opacity = Math.max(0.25, b.amt); }
      blocksEl.appendChild(cell);
    }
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
      if (i < fullH) html += '<span class="heart full">\u2665</span>';
      else if (i === fullH && partAmt > 0) html += '<span class="heart partial" style="opacity:' + (0.35 + partAmt / HP_PER_HEART * 0.65).toFixed(2) + '">\u2665</span>';
      else html += '<span class="heart empty">\u2665</span>';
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
    for (let i = 0; i < tk.cap; i++) {
      const cell = cells[i], b = tk.blocks[i];
      if (b) { if (!cell.classList.contains("filled")) { cell.classList.add("filled"); cell.style.background = (COLORS[b.type] && COLORS[b.type].hex) || (WATER_TYPES[b.type] && WATER_TYPES[b.type].color) || "#888"; }
        cell.style.opacity = (i === 0 && b.amt < 1) ? Math.max(0.25, b.amt) : 1; }
      else if (cell.classList.contains("filled")) { cell.classList.remove("filled"); cell.style.background = ""; cell.style.opacity = 1; }
    }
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
function renderMonsterPreview(typeKey, isBoss, bossDef) {
  const cacheKey = isBoss ? "boss_" + bossDef.name : typeKey;
  if (monsterPreviews[cacheKey]) return monsterPreviews[cacheKey];
  const oc = document.createElement("canvas");
  const size = 56; oc.width = size * 2; oc.height = size * 2;
  const octx = oc.getContext("2d");
  octx.scale(2, 2); octx.translate(size / 2, size / 2);
  const saved = ctx; ctx = octx;
  try {
    if (isBoss) {
      const e = { anim: 0.5, facing: 0, def: bossDef };
      drawBossSprite(e, Math.min(bossDef.radius, 24), bossDef.color);
    } else {
      const t = ENEMY_TYPES[typeKey];
      const r = Math.min(t.radius, 20);
      const e = { anim: 0.5, facing: 0, shielded: !!t.shield, def: t };
      const sprite = t.sprite;
      if (sprite === "bat") drawBat(e, r, t.color);
      else if (sprite === "slime") drawSlime(e, r, t.color, false);
      else if (sprite === "slimelet") drawSlime(e, r, t.color, true);
      else if (sprite === "mushroom") drawMushroom(e, r, t.color);
      else if (sprite === "knight") drawKnight(e, r, t.color);
      else if (sprite === "spider") drawSpider(e, r, t.color);
      else if (sprite === "toad") drawToad(e, r, t.color);
      else { octx.fillStyle = t.color; octx.beginPath(); octx.arc(0, 0, r, 0, 6.28); octx.fill(); }
    }
  } catch (err) {}
  ctx = saved;
  monsterPreviews[cacheKey] = oc.toDataURL();
  return monsterPreviews[cacheKey];
}

function renderBook() {
  const c = document.getElementById("book-content");
  if (bookTab === "cookbook") {
    let html = "";
    // discovered first, then locked
    const discovered = RECIPES.filter(r => cookbook.has(r.key));
    const locked = RECIPES.filter(r => !cookbook.has(r.key));
    for (const r of discovered) { const o = r.output; html += `<div class="entry"><h3><span class="swatch" style="background:${o.color}"></span>${o.name} ${r.icon}</h3><p><span class="tag recipe">RECIPE</span> ${r.hint}</p><p>${o.desc}</p></div>`; }
    for (const r of locked) { html += `<div class="entry locked"><h3>🔒 ??? </h3><p>Undiscovered recipe — mix it or find a Recipe Page.</p></div>`; }
    html += `<div class="entry"><h3><span class="swatch" style="background:${WATER_TYPES.black.color}"></span>Black Water 🖤</h3><p><span class="tag recipe">FALLBACK</span> any mix with no matching recipe</p><p>${WATER_TYPES.black.desc}</p></div>`;
    c.innerHTML = html;
  } else {
    let html = "";
    const monsterKeys = ["bat", "spider", "mushroom", "slime", "blobling", "knight", "toad"];
    // discovered first, then locked
    const knownM = monsterKeys.filter(k => monstro.has(k));
    const unknownM = monsterKeys.filter(k => !monstro.has(k));
    const knownB = BOSS_TYPES.filter(b => monstroBoss.has(b.name));
    const unknownB = BOSS_TYPES.filter(b => !monstroBoss.has(b.name));
    for (const k of knownM) { const t = ENEMY_TYPES[k]; const img = renderMonsterPreview(k, false, null); html += `<div class="entry" style="display:flex;gap:12px;align-items:center"><img class="monster-preview" src="${img}"><div><h3><span class="swatch" style="background:${t.color}"></span>${t.name}</h3><p>HP ~${t.hp} · Speed ${t.speed} · Contact ${t.dmg}</p><p>${weakTags(t.weak, t.resist)}</p><p>${t.notes}</p></div></div>`; }
    for (const b of knownB) { const img = renderMonsterPreview(null, true, b); html += `<div class="entry" style="border-left-color:#ff9aa6;display:flex;gap:12px;align-items:center"><img class="monster-preview" src="${img}"><div><h3><span class="swatch" style="background:${b.color}"></span>${b.name} 👑</h3><p>HP ~${b.hp} · BOSS</p><p>${weakTags(b.weak, b.resist)}</p><p>${b.notes}</p></div></div>`; }
    for (const k of unknownM) { html += `<div class="entry locked"><h3>🔒 ??? </h3><p>Unknown specimen. Find a Monstropedia Page.</p></div>`; }
    for (const b of unknownB) { html += `<div class="entry locked"><h3>🔒 ??? (Boss)</h3><p>A great shadow looms, undocumented.</p></div>`; }
    c.innerHTML = html;
  }
}
function weakTags(weak, resist) {
  const wn = (weak || []).map(k => WATER_TYPES[k] ? WATER_TYPES[k].name : k);
  const rn = (resist || []).map(k => k === "frontal" ? "frontal hits" : (WATER_TYPES[k] ? WATER_TYPES[k].name : k));
  let s = ""; if (wn.length) s += `<span class="tag weak">WEAK: ${wn.join(", ")}</span> `; if (rn.length) s += `<span class="tag resist">RESIST: ${rn.join(", ")}</span>`; return s;
}

/* ===========================================================================
   21. RENDER
   =========================================================================== */
function render() {
  ctx.clearRect(0, 0, W, H);
  ctx.save();
  if (G.shake > 0) ctx.translate(rand(-G.shake, G.shake), rand(-G.shake, G.shake));

  drawGround();
  drawWorldEdge();
  for (const p of pools) drawPool(p);
  for (const d of decos) if (onScreen(d.x, d.y, 40)) drawDeco(d);
  for (const g of gems) if (onScreen(g.x, g.y)) drawGem(g);
  for (const c of chests) if (onScreen(c.x, c.y)) drawChest(c);
  for (const h of heartDrops) if (onScreen(h.x, h.y)) drawHeartDrop(h);
  for (const p of particles) if (onScreen(p.x, p.y, 20)) drawParticle(p);
  for (const e of enemies) if (onScreen(e.x, e.y, e.radius + 30)) drawEnemy(e);
  for (const p of eProj) if (onScreen(p.x, p.y)) drawEProj(p);
  for (const p of pProj) if (onScreen(p.x, p.y)) drawPProj(p);
  if (player) drawPlayer();
  drawFx();
  ctx.restore();
  drawVignette();

  const boss = enemies.find(e => e.isBoss);
  if (boss) drawBossBar(boss);
  drawMinimap();
  if (player && player.hurtFlash > 0) { ctx.fillStyle = `rgba(255,40,60,${player.hurtFlash * 0.6})`; ctx.fillRect(0, 0, W, H); }
}

function drawGround() {
  const T = 80;
  const x0 = Math.floor(cam.x / T), y0 = Math.floor(cam.y / T);
  const x1 = Math.ceil((cam.x + W) / T), y1 = Math.ceil((cam.y + H) / T);
    const G0 = ["#1b3326", "#1f3a2b", "#22402f"];
    const dot = "rgba(120,200,140,0.06)";
  for (let tx = x0; tx < x1; tx++) for (let ty = y0; ty < y1; ty++) {
    const h = ((tx * 73856093) ^ (ty * 19349663)) >>> 0;
    ctx.fillStyle = G0[h % 3];
    ctx.fillRect(sx(tx * T), sy(ty * T), T + 1, T + 1);
    if (h % 7 === 0) { ctx.fillStyle = dot; ctx.fillRect(sx(tx * T) + 12, sy(ty * T) + 18, 10, 10); }
    else if (h % 11 === 0) { // soft darker mottling breaks up the tiling
      ctx.fillStyle = "rgba(0,0,0,0.10)";
      ctx.beginPath(); ctx.ellipse(sx(tx * T) + T * 0.55, sy(ty * T) + T * 0.4, 26, 15, (h % 5) * 0.6, 0, 6.28); ctx.fill();
    }
  }
}
// cached edge vignette (rebuilt on resize; declared with the globals)
function drawVignette() {
  if (!vignetteGrad) {
    vignetteGrad = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.45, W / 2, H / 2, Math.max(W, H) * 0.72);
    vignetteGrad.addColorStop(0, "rgba(0,0,0,0)");
    vignetteGrad.addColorStop(1, "rgba(0,0,10,0.32)");
  }
  ctx.fillStyle = vignetteGrad; ctx.fillRect(0, 0, W, H);
}
function drawWorldEdge() {
    ctx.save(); ctx.fillStyle = "#0a1622";
  if (cam.x < 0) ctx.fillRect(0, 0, -cam.x, H);
  if (cam.y < 0) ctx.fillRect(0, 0, W, -cam.y);
  if (cam.x + W > WORLD.w) ctx.fillRect(sx(WORLD.w), 0, W, H);
  if (cam.y + H > WORLD.h) ctx.fillRect(0, sy(WORLD.h), W, H);
    ctx.strokeStyle = "rgba(58,166,255,0.4)"; ctx.lineWidth = 6;
  ctx.strokeRect(sx(0), sy(0), WORLD.w, WORLD.h);
  ctx.restore();
}
function drawDeco(d) {
  const x = sx(d.x), y = sy(d.y), s = d.s;
  if (d.kind === "tree") { ctx.fillStyle = "#3b2a1a"; ctx.fillRect(x - 3 * s, y - 2 * s, 6 * s, 14 * s); ctx.fillStyle = "#2f7a3e"; ctx.beginPath(); ctx.arc(x, y - 12 * s, 16 * s, 0, 6.28); ctx.fill(); ctx.fillStyle = "#37934a"; ctx.beginPath(); ctx.arc(x - 6 * s, y - 16 * s, 9 * s, 0, 6.28); ctx.fill(); }
  else if (d.kind === "bush") { ctx.fillStyle = "#2c6b39"; ctx.beginPath(); ctx.arc(x, y, 11 * s, 0, 6.28); ctx.arc(x + 8 * s, y + 2 * s, 8 * s, 0, 6.28); ctx.arc(x - 8 * s, y + 2 * s, 8 * s, 0, 6.28); ctx.fill(); }
  else if (d.kind === "rock") { ctx.fillStyle = "#55606b"; ctx.beginPath(); ctx.moveTo(x - 10 * s, y + 6 * s); ctx.lineTo(x - 4 * s, y - 7 * s); ctx.lineTo(x + 6 * s, y - 5 * s); ctx.lineTo(x + 11 * s, y + 6 * s); ctx.closePath(); ctx.fill(); }
  else if (d.kind === "flower") { ctx.fillStyle = ["#ffd24a", "#ff8df0", "#ff7a6a", "#caf0ff"][(d.x | 0) % 4]; for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28 + d.h; ctx.beginPath(); ctx.arc(x + Math.cos(a) * 4 * s, y + Math.sin(a) * 4 * s, 3 * s, 0, 6.28); ctx.fill(); } ctx.fillStyle = "#fff7c0"; ctx.beginPath(); ctx.arc(x, y, 2.5 * s, 0, 6.28); ctx.fill(); }
  else if (d.kind === "reed") {
    ctx.strokeStyle = "#3d7a46"; ctx.lineWidth = 2;
    for (let i = -1; i <= 1; i++) {
      const sway = Math.sin(G.time * 1.4 + d.h + i) * 2.4;
      ctx.beginPath(); ctx.moveTo(x + i * 3.4 * s, y + 4 * s);
      ctx.quadraticCurveTo(x + i * 3.4 * s + sway * 0.5, y - 8 * s, x + i * 4.4 * s + sway, y - 17 * s);
      ctx.stroke();
    }
    ctx.fillStyle = "#8a6535"; ctx.beginPath(); ctx.ellipse(x + 4.4 * s + Math.sin(G.time * 1.4 + d.h + 1) * 2.4, y - 17 * s, 2.2 * s, 5 * s, 0.15, 0, 6.28); ctx.fill();
  }
  else if (d.kind === "stone") {
    ctx.fillStyle = "#4d5761"; ctx.beginPath(); ctx.ellipse(x, y, 6 * s, 4.5 * s, d.h, 0, 6.28); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.14)"; ctx.beginPath(); ctx.ellipse(x - 1.5 * s, y - 1.5 * s, 3 * s, 2 * s, d.h, 0, 6.28); ctx.fill();
  }
  else { ctx.strokeStyle = "#2f6b3c"; ctx.lineWidth = 2; for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(x + i * 3 * s, y + 5 * s); ctx.lineTo(x + i * 3 * s + Math.sin(d.h + i) * 3, y - 6 * s); ctx.stroke(); } }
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
function labelPill(x, y, text, color) {
  ctx.font = "bold 11px sans-serif";
  const w = ctx.measureText(text).width + 14;
  ctx.fillStyle = "rgba(0,0,0,0.5)";
  if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(x - w / 2, y - 8, w, 16, 8); ctx.fill(); }
  else ctx.fillRect(x - w / 2, y - 8, w, 16);
  ctx.fillStyle = color; ctx.textAlign = "center"; ctx.fillText(text, x, y + 4);
}

function drawPool(p) {
  if (!onScreen(p.x, p.y, p.r + 70)) return;
  const x = sx(p.x), y = sy(p.y), r = p.r;
  ctx.save();
  // muddy outer bank, then a rim of wet sand
  blobPath(x, y, r + 13, p.wob); ctx.fillStyle = "#233022"; ctx.fill();
  blobPath(x, y, r + 6, p.wob); ctx.fillStyle = "#57492c"; ctx.fill();
  if (p.empty) {
    // dry cracked bed
    blobPath(x, y, r, p.wob); ctx.fillStyle = "#3b3327"; ctx.fill();
    ctx.save(); blobPath(x, y, r, p.wob); ctx.clip();
    ctx.fillStyle = "rgba(0,0,0,0.22)"; ctx.beginPath(); ctx.ellipse(x, y + r * 0.25, r * 0.7, r * 0.4, 0, 0, 6.28); ctx.fill();
    ctx.strokeStyle = "#241f15"; ctx.lineWidth = 2; ctx.beginPath();
    ctx.moveTo(x - r * 0.6, y - r * 0.25); ctx.lineTo(x - r * 0.15, y); ctx.lineTo(x + r * 0.35, y - r * 0.35);
    ctx.moveTo(x - r * 0.15, y); ctx.lineTo(x - r * 0.05, y + r * 0.45);
    ctx.moveTo(x + r * 0.15, y + r * 0.5); ctx.lineTo(x + r * 0.3, y + r * 0.1) ; ctx.lineTo(x + r * 0.65, y + r * 0.2);
    ctx.stroke();
    ctx.restore();
    if (p.raining > 0) drawRain(x, y, r);
    else labelPill(x, y + r + 16, "☂ " + Math.ceil(p.cooldown) + "s", "#c9b790");
  } else {
    const col = waterColorHex(p.color);
    blobPath(x, y, r, p.wob);
    // depth gradient lit from the top-left
    const grd = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r * 1.05);
    grd.addColorStop(0, col); grd.addColorStop(0.55, col); grd.addColorStop(1, "#082438");
    ctx.fillStyle = grd; ctx.fill();
    ctx.save(); blobPath(x, y, r, p.wob); ctx.clip();
    // drifting ripple rings
    ctx.strokeStyle = "rgba(255,255,255,0.22)"; ctx.lineWidth = 1.5;
    for (let ring = 0; ring < 3; ring++) { ctx.beginPath(); ctx.arc(x, y, r * 0.35 + ring * 17 + (G.time * 16) % 17, 0, 6.28); ctx.stroke(); }
    // specular highlights (soft crescents that sway with the water)
    const sway = Math.sin(G.time * 1.3) * r * 0.04;
    ctx.fillStyle = "rgba(255,255,255,0.20)";
    ctx.beginPath(); ctx.ellipse(x - r * 0.34 + sway, y - r * 0.4, r * 0.34, r * 0.12, -0.5, 0, 6.28); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.10)";
    ctx.beginPath(); ctx.ellipse(x + r * 0.22 - sway, y + r * 0.18, r * 0.46, r * 0.14, 0.3, 0, 6.28); ctx.fill();
    // drifting glints
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05 + G.time * 0.35 + p.x * 0.01;
      const rr = r * (0.25 + ((i * 37) % 55) / 100);
      ctx.globalAlpha = 0.28 + 0.22 * Math.sin(G.time * 3 + i * 2.1);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.9, 2, 2);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
    // shoreline: thin foam plus a coloured rim that signals the water type
    blobPath(x, y, r, p.wob); ctx.strokeStyle = "rgba(255,255,255,0.35)"; ctx.lineWidth = 1.5; ctx.stroke();
    blobPath(x, y, r + 2.5, p.wob); ctx.strokeStyle = col; ctx.globalAlpha = 0.75; ctx.lineWidth = 2.5; ctx.stroke(); ctx.globalAlpha = 1;
    labelPill(x, y + r + 18, Math.ceil(p.vol) + "/" + p.max, "#eaf6ff");
  }
  ctx.restore();
}
function drawRain(x, y, r) {
  ctx.save(); ctx.fillStyle = "#9fb3c8"; ctx.beginPath();
  ctx.arc(x - 16, y - r - 18, 14, 0, 6.28); ctx.arc(x + 4, y - r - 24, 18, 0, 6.28); ctx.arc(x + 22, y - r - 16, 13, 0, 6.28); ctx.fill();
  ctx.strokeStyle = "rgba(120,200,255,0.7)"; ctx.lineWidth = 2;
  for (let i = 0; i < 8; i++) { const rx = x - 24 + i * 6 + (G.time * 200 % 6); const ry = (y - r - 6 + (G.time * 300 + i * 30) % (r + 10)); ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx, ry + 8); ctx.stroke(); }
  ctx.restore();
}

function drawGem(g) {
  const x = sx(g.x), y = sy(g.y), s = g.big ? 13 : 8, bob = Math.sin(g.t * 4) * 2;
  ctx.save(); ctx.translate(x, y + bob); ctx.fillStyle = g.big ? "#ff8df0" : "#7be0ff"; ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 14;
  ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(s * 0.8, 0); ctx.lineTo(0, s); ctx.lineTo(-s * 0.8, 0); ctx.closePath(); ctx.fill();
  ctx.shadowBlur = 0; ctx.fillStyle = "rgba(255,255,255,0.7)"; ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(s * 0.4, -s * 0.2); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill(); ctx.restore();
}
function drawHeartDrop(h) {
  const x = sx(h.x), y = sy(h.y) + Math.sin(h.t * 4) * 3;
  const s = h.big ? 13 : 8;
  ctx.save();
  ctx.fillStyle = h.big ? "#ff3a5a" : "#ff8a96";
  ctx.shadowColor = "#ff3a5a"; ctx.shadowBlur = h.big ? 16 : 8;
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.6);
  ctx.bezierCurveTo(x - s, y - s * 0.3, x - s * 0.5, y - s, x, y - s * 0.4);
  ctx.bezierCurveTo(x + s * 0.5, y - s, x + s, y - s * 0.3, x, y + s * 0.6);
  ctx.fill();
  if (h.big) { ctx.fillStyle = "rgba(255,255,255,0.5)"; ctx.font = "bold 10px sans-serif"; ctx.textAlign = "center"; ctx.shadowBlur = 0; ctx.fillText("+", x, y + 1); }
  ctx.restore();
}
function drawChest(c) {
  const x = sx(c.x), y = sy(c.y) + Math.sin(c.t * 5) * 4;
  if (c.requiredType) {
    // colored chest: larger, glowing, with required water color
    const wt = WATER_TYPES[c.requiredType];
    const col = wt ? wt.color : "#fff";
    const pulse = 0.7 + Math.sin(c.t * 4) * 0.3;
    ctx.save();
    ctx.shadowColor = col; ctx.shadowBlur = 20 * pulse;
    // body
    ctx.fillStyle = "#4a3018"; ctx.fillRect(x - 17, y - 12, 34, 24);
    // lid with water color
    ctx.fillStyle = col; ctx.globalAlpha = 0.85; ctx.fillRect(x - 17, y - 12, 34, 8); ctx.globalAlpha = 1;
    // band
    ctx.fillStyle = "#2a1808"; ctx.fillRect(x - 17, y - 3, 34, 3);
    // lock gem (water color)
    ctx.fillStyle = col; ctx.shadowBlur = 12;
    ctx.beginPath(); ctx.arc(x, y - 0, 4, 0, 6.28); ctx.fill();
    // sparkles around
    ctx.shadowBlur = 0;
    for (let i = 0; i < 4; i++) {
      const sa = c.t * 2 + i * 1.57;
      const sr = 22 + Math.sin(c.t * 3 + i) * 4;
      ctx.fillStyle = col; ctx.globalAlpha = 0.5 + Math.sin(c.t * 5 + i * 2) * 0.3;
      ctx.beginPath(); ctx.arc(x + Math.cos(sa) * sr, y + Math.sin(sa) * sr, 2, 0, 6.28); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  } else {
    ctx.save(); ctx.shadowColor = c.boss ? "#ffd24a" : "#3aa6ff"; ctx.shadowBlur = 16;
    ctx.fillStyle = "#7a4a22"; ctx.fillRect(x - 13, y - 9, 26, 18);
    ctx.fillStyle = c.boss ? "#ffd24a" : "#caa56a"; ctx.fillRect(x - 13, y - 9, 26, 6);
    ctx.fillStyle = "#3a2410"; ctx.fillRect(x - 13, y - 2, 26, 3);
    ctx.fillStyle = c.boss ? "#fff0b0" : "#ffd24a"; ctx.fillRect(x - 2, y - 4, 4, 7); ctx.restore();
  }
}

// ---- enemy creature sprites ----
function drawEnemy(e) {
  const x = sx(e.x), y = sy(e.y), r = e.radius;
  let tint = e.def.color; if (e.hurt > 0) tint = "#ffffff"; if (e.stunT > 0) tint = "#bfe6ff";
  ctx.save(); ctx.translate(x, y);
  const sprite = e.isBoss ? e.def.sprite : e.def.sprite;
  if (e.isBoss) drawBossSprite(e, r, tint);
  else if (sprite === "bat") drawBat(e, r, tint);
  else if (sprite === "slime") drawSlime(e, r, tint, false);
  else if (sprite === "slimelet") drawSlime(e, r, tint, true);
  else if (sprite === "mushroom") drawMushroom(e, r, tint);
  else if (sprite === "knight") drawKnight(e, r, tint);
  else if (sprite === "spider") drawSpider(e, r, tint);
  else if (sprite === "toad") drawToad(e, r, tint);
  else { ctx.fillStyle = tint; ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.28); ctx.fill(); }
  ctx.restore();

  if (e.burnT > 0) statusRing(x, y, r, "#ff7a1a");
  if (e.poisonT > 0) statusRing(x, y, r, "#7bff3a");
  if (e.slowT > 0 || e.stunT > 0) statusRing(x, y, r, "#7fe9ff");
  if (!e.isBoss && e.hp < e.maxHp) { ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.fillRect(x - r, y - r - 10, r * 2, 4); ctx.fillStyle = "#ff5a6b"; ctx.fillRect(x - r, y - r - 10, r * 2 * clamp(e.hp / e.maxHp, 0, 1), 4); }
}
function eye(dx, dy, s) { ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(dx, dy, s, 0, 6.28); ctx.fill(); ctx.fillStyle = "#111"; ctx.beginPath(); ctx.arc(dx + s * 0.3, dy, s * 0.5, 0, 6.28); ctx.fill(); }
function drawBat(e, r, tint) {
  const flap = Math.sin(e.anim * 12) * 0.5;
  ctx.fillStyle = "#3a3050";
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-r * 1.6, -r * (0.6 + flap), -r * 1.8, r * 0.4); ctx.quadraticCurveTo(-r, r * 0.2, 0, 0); ctx.fill();
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(r * 1.6, -r * (0.6 + flap), r * 1.8, r * 0.4); ctx.quadraticCurveTo(r, r * 0.2, 0, 0); ctx.fill();
  ctx.fillStyle = tint; ctx.beginPath(); ctx.arc(0, 0, r * 0.7, 0, 6.28); ctx.fill();
  ctx.fillStyle = "#2a2238"; ctx.beginPath(); ctx.moveTo(-r * 0.5, -r * 0.5); ctx.lineTo(-r * 0.2, -r * 0.1); ctx.lineTo(-r * 0.6, -r * 0.1); ctx.fill(); ctx.beginPath(); ctx.moveTo(r * 0.5, -r * 0.5); ctx.lineTo(r * 0.2, -r * 0.1); ctx.lineTo(r * 0.6, -r * 0.1); ctx.fill();
  eye(-r * 0.25, 0, r * 0.16); eye(r * 0.25, 0, r * 0.16);
}
function drawSlime(e, r, tint, small) {
  const sq = 1 + Math.sin(e.anim * 6) * 0.08;
  ctx.fillStyle = tint; ctx.globalAlpha = 0.92;
  ctx.beginPath(); ctx.ellipse(0, r * 0.15, r, r * sq, 0, Math.PI, 0); ctx.lineTo(r, r * 0.8); ctx.quadraticCurveTo(0, r * 1.1, -r, r * 0.8); ctx.closePath(); ctx.fill();
  ctx.globalAlpha = 1; ctx.fillStyle = "rgba(255,255,255,0.25)"; ctx.beginPath(); ctx.ellipse(-r * 0.3, -r * 0.2, r * 0.3, r * 0.2, 0, 0, 6.28); ctx.fill();
  eye(-r * 0.3, 0, r * (small ? 0.2 : 0.16)); eye(r * 0.3, 0, r * (small ? 0.2 : 0.16));
}
function drawMushroom(e, r, tint) {
  ctx.fillStyle = "#e8dcc0"; ctx.fillRect(-r * 0.35, 0, r * 0.7, r * 0.9);
  ctx.fillStyle = tint; ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.8, 0, Math.PI, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.7)"; for (const d of [[-r * 0.4, -r * 0.3], [r * 0.35, -r * 0.25], [0, -r * 0.5]]) { ctx.beginPath(); ctx.arc(d[0], d[1], r * 0.14, 0, 6.28); ctx.fill(); }
  eye(-r * 0.22, r * 0.4, r * 0.12); eye(r * 0.22, r * 0.4, r * 0.12);
}
function drawKnight(e, r, tint) {
  ctx.fillStyle = "#5a6470"; ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.28); ctx.fill();
  ctx.fillStyle = tint; ctx.fillRect(-r * 0.7, -r * 0.7, r * 1.4, r * 1.0);
  ctx.fillStyle = "#10151c"; ctx.fillRect(-r * 0.5, -r * 0.3, r, r * 0.22);
  ctx.fillStyle = "#ff6a6a"; ctx.fillRect(-r * 0.4, -r * 0.27, r * 0.25, r * 0.16);
  // shield arc along facing — only while the shield is intact
  if (e.shielded) { ctx.strokeStyle = "#bfe6ff"; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, r + 6, e.facing - 1.0, e.facing + 1.0); ctx.stroke(); }
}
function drawSpider(e, r, tint) {
  ctx.strokeStyle = "#1a1420"; ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) { const a = 0.5 + i * 0.5 + Math.sin(e.anim * 14 + i) * 0.2; for (const sgn of [-1, 1]) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * r * 1.6 * sgn, Math.sin(a) * r * 1.2); ctx.stroke(); } }
  ctx.fillStyle = tint; ctx.beginPath(); ctx.arc(0, 0, r * 0.8, 0, 6.28); ctx.fill();
  ctx.fillStyle = "#1a1420"; ctx.beginPath(); ctx.arc(0, -r * 0.6, r * 0.45, 0, 6.28); ctx.fill();
  eye(-r * 0.2, -r * 0.6, r * 0.12); eye(r * 0.2, -r * 0.6, r * 0.12);
}
function drawToad(e, r, tint) {
  const puff = 1 + Math.sin(e.anim * 4) * 0.06;
  ctx.fillStyle = tint; ctx.beginPath(); ctx.ellipse(0, r * 0.1, r * puff, r * 0.85 * puff, 0, 0, 6.28); ctx.fill();
  ctx.fillStyle = "rgba(0,0,0,0.18)"; for (const d of [[-r * 0.4, 0], [r * 0.3, r * 0.2], [0, r * 0.4]]) { ctx.beginPath(); ctx.arc(d[0], d[1], r * 0.12, 0, 6.28); ctx.fill(); }
  ctx.fillStyle = tint; ctx.beginPath(); ctx.arc(-r * 0.4, -r * 0.5, r * 0.3, 0, 6.28); ctx.arc(r * 0.4, -r * 0.5, r * 0.3, 0, 6.28); ctx.fill();
  eye(-r * 0.4, -r * 0.55, r * 0.16); eye(r * 0.4, -r * 0.55, r * 0.16);
}
function drawBossSprite(e, r, tint) {
  ctx.shadowColor = e.def.color; ctx.shadowBlur = 24;
  const s = e.def.sprite;
  if (s === "golem") {
    ctx.fillStyle = tint; ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28 + e.anim * 0.3; ctx[i ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); ctx.fill();
    ctx.shadowBlur = 0; ctx.fillStyle = "rgba(255,255,255,0.25)"; ctx.beginPath(); ctx.arc(0, 0, r * 0.55, 0, 6.28); ctx.fill();
    eye(-r * 0.25, -r * 0.1, r * 0.12); eye(r * 0.25, -r * 0.1, r * 0.12);
  } else if (s === "warden") {
    ctx.fillStyle = tint; ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.28); ctx.fill();
    ctx.shadowBlur = 0; ctx.strokeStyle = "#bfe6ff"; ctx.lineWidth = 4; for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28 + e.anim; ctx.beginPath(); ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); ctx.lineTo(Math.cos(a) * (r + 16), Math.sin(a) * (r + 16)); ctx.stroke(); }
    eye(-r * 0.3, -r * 0.1, r * 0.16); eye(r * 0.3, -r * 0.1, r * 0.16);
  } else if (s === "void") {
    ctx.fillStyle = "#1a1226"; ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.28); ctx.fill();
    ctx.shadowBlur = 0; ctx.strokeStyle = tint; ctx.lineWidth = 3; for (let ring = 0; ring < 3; ring++) { ctx.beginPath(); ctx.arc(0, 0, r * 0.4 + ring * 12 + (e.anim * 20) % 12, 0, 6.28); ctx.stroke(); }
    ctx.fillStyle = "#ff5a6b"; ctx.beginPath(); ctx.arc(0, 0, r * 0.25, 0, 6.28); ctx.fill();
  } else if (s === "shell") { // magma turtle: dark shell over glowing cracks
    ctx.fillStyle = "#3a2620"; ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.28); ctx.fill();
    ctx.shadowBlur = 0; ctx.strokeStyle = tint; ctx.lineWidth = 4;
    const pulse = 0.6 + Math.sin(e.anim * 3) * 0.4; ctx.globalAlpha = pulse;
    ctx.beginPath(); ctx.moveTo(-r * 0.6, -r * 0.2); ctx.lineTo(-r * 0.1, 0); ctx.lineTo(-r * 0.4, r * 0.5);
    ctx.moveTo(-r * 0.1, 0); ctx.lineTo(r * 0.5, -r * 0.35); ctx.moveTo(-r * 0.1, 0); ctx.lineTo(r * 0.4, r * 0.45); ctx.stroke();
    ctx.globalAlpha = 1; ctx.strokeStyle = "#241611"; ctx.lineWidth = 3;
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28; ctx.beginPath(); ctx.arc(0, 0, r * 0.72, a, a + 0.6); ctx.stroke(); }
    eye(-r * 0.25, -r * 0.15, r * 0.11); eye(r * 0.25, -r * 0.15, r * 0.11);
  } else if (s === "queen") { // bog slime with a crown
    const sq = 1 + Math.sin(e.anim * 5) * 0.06;
    ctx.fillStyle = tint; ctx.globalAlpha = 0.94;
    ctx.beginPath(); ctx.ellipse(0, r * 0.12, r, r * 0.85 * sq, 0, Math.PI, 0); ctx.lineTo(r, r * 0.72); ctx.quadraticCurveTo(0, r * 1.05, -r, r * 0.72); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 1; ctx.shadowBlur = 0;
    ctx.fillStyle = "#ffd24a"; ctx.beginPath();
    ctx.moveTo(-r * 0.5, -r * 0.55); ctx.lineTo(-r * 0.35, -r * 0.95) ; ctx.lineTo(-r * 0.18, -r * 0.6);
    ctx.lineTo(0, -r * 1.05); ctx.lineTo(r * 0.18, -r * 0.6); ctx.lineTo(r * 0.35, -r * 0.95); ctx.lineTo(r * 0.5, -r * 0.55); ctx.closePath(); ctx.fill();
    eye(-r * 0.3, -r * 0.05, r * 0.15); eye(r * 0.3, -r * 0.05, r * 0.15);
  } else if (s === "reaper") { // sleek wind wraith with trailing streaks
    ctx.shadowBlur = 0; ctx.strokeStyle = tint; ctx.lineWidth = 3; ctx.globalAlpha = 0.5;
    for (let i = 0; i < 3; i++) { const off = (e.anim * 60 + i * 14) % 40; ctx.beginPath(); ctx.arc(-Math.cos(e.facing) * off, -Math.sin(e.facing) * off, r * (0.9 - i * 0.18), e.facing + 2.2, e.facing - 2.2); ctx.stroke(); }
    ctx.globalAlpha = 1; ctx.fillStyle = tint;
    ctx.save(); ctx.rotate(e.facing);
    ctx.beginPath(); ctx.moveTo(r, 0); ctx.quadraticCurveTo(-r * 0.2, -r * 0.85, -r, -r * 0.25); ctx.quadraticCurveTo(-r * 0.35, 0, -r, r * 0.25); ctx.quadraticCurveTo(-r * 0.2, r * 0.85, r, 0); ctx.fill();
    ctx.restore();
    eye(Math.cos(e.facing) * r * 0.4 - r * 0.08, Math.sin(e.facing) * r * 0.4, r * 0.12); eye(Math.cos(e.facing) * r * 0.4 + r * 0.12, Math.sin(e.facing) * r * 0.4, r * 0.12);
  } else if (s === "sovereign") { // pale radiant monarch
    ctx.fillStyle = tint; ctx.beginPath(); ctx.arc(0, 0, r * 0.85, 0, 6.28); ctx.fill();
    ctx.shadowBlur = 0; ctx.strokeStyle = "rgba(255,255,255,0.75)"; ctx.lineWidth = 3;
    for (let i = 0; i < 10; i++) { const a = i / 10 * 6.28 + e.anim * 0.5; const rr = r * (1.05 + (i % 2) * 0.22); ctx.beginPath(); ctx.moveTo(Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.85); ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); ctx.stroke(); }
    ctx.fillStyle = "#b9a8e8"; ctx.beginPath(); ctx.arc(0, 0, r * 0.3, 0, 6.28); ctx.fill();
    eye(-r * 0.28, -r * 0.12, r * 0.12); eye(r * 0.28, -r * 0.12, r * 0.12);
  } else { // moth
    ctx.fillStyle = tint; const flap = Math.sin(e.anim * 6) * 0.4;
    for (const sgn of [-1, 1]) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(sgn * r * 1.8, -r * (1 + flap), sgn * r * 1.4, r); ctx.quadraticCurveTo(sgn * r * 0.6, r * 0.4, 0, 0); ctx.fill(); }
    ctx.shadowBlur = 0; ctx.fillStyle = "#2a1f30"; ctx.beginPath(); ctx.ellipse(0, 0, r * 0.4, r * 0.7, 0, 0, 6.28); ctx.fill();
    eye(-r * 0.15, -r * 0.2, r * 0.12); eye(r * 0.15, -r * 0.2, r * 0.12);
  }
}
function statusRing(x, y, r, c) { ctx.strokeStyle = c; ctx.globalAlpha = 0.6; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, r + 4, 0, 6.28); ctx.stroke(); ctx.globalAlpha = 1; }

function drawEProj(p) { const x = sx(p.x), y = sy(p.y); ctx.fillStyle = p.c; ctx.shadowColor = p.c; ctx.shadowBlur = 8; ctx.beginPath(); ctx.arc(x, y, p.r, 0, 6.28); ctx.fill(); ctx.shadowBlur = 0; }
function drawPProj(p) {
  const x = sx(p.x), y = sy(p.y);
  ctx.save(); ctx.translate(x, y); ctx.fillStyle = p.wt.color; ctx.shadowColor = p.wt.color; ctx.shadowBlur = 10;
  if (p.wt.particle === "star") { drawStar(0, 0, p.r + 2, (p.r + 2) / 2, 5); ctx.fill(); }
  else if (p.pierce) { const a = Math.atan2(p.vy, p.vx); ctx.rotate(a); ctx.fillRect(-10, -p.r * 0.6, 22, p.r * 1.2); }
  else { ctx.beginPath(); ctx.arc(0, 0, p.r, 0, 6.28); ctx.fill(); }
  ctx.restore(); ctx.shadowBlur = 0;
}

function drawPlayer() {
  const x = sx(player.x), y = sy(player.y);
  const r = player.radius;
  const aimAng = Math.atan2(lastAim.y, lastAim.x); // where shots go
  const faceAng = player.face;                      // where the body looks (movement dir)
  const wt = activeWaterType(); const col = wt ? wt.color : "#9fb3c8";
  const bob = Math.sin(player.walk) * 2;
  ctx.save(); ctx.translate(x, y + bob);
  // shadow
  ctx.fillStyle = "rgba(0,0,0,0.3)"; ctx.beginPath(); ctx.ellipse(0, r + 6 - bob, r * 0.9, r * 0.4, 0, 0, 6.28); ctx.fill();
  // backpack tank, mounted on the back (opposite the facing direction)
  ctx.save(); ctx.rotate(faceAng);
  ctx.fillStyle = col; ctx.shadowColor = col; ctx.shadowBlur = player.dashTimer > 0 ? 22 : 8;
  ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-r - 4, -r * 0.55, r * 0.7, r * 1.1, 4) : ctx.rect(-r - 4, -r * 0.55, r * 0.7, r * 1.1); ctx.fill();
  ctx.shadowBlur = 0; ctx.restore();
  // body
  ctx.fillStyle = "#e8f4ff"; ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.28); ctx.fill();
  ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.stroke();
  // facing: forward nose + eyes pointing the way the player moves
  ctx.save(); ctx.rotate(faceAng);
  ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(r * 0.55, -r * 0.45); ctx.lineTo(r + 5, 0); ctx.lineTo(r * 0.55, r * 0.45); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#10202e"; ctx.beginPath(); ctx.arc(r * 0.35, -r * 0.35, r * 0.16, 0, 6.28); ctx.arc(r * 0.35, r * 0.35, r * 0.16, 0, 6.28); ctx.fill();
  ctx.restore();
  // water gun, pointing toward the aim/shot direction
  ctx.save(); ctx.rotate(aimAng);
  ctx.fillStyle = "#1b3240"; ctx.fillRect(r - 4, -4, 18, 8);
  ctx.fillStyle = col; ctx.fillRect(r + 9, -5, 5, 10);
  ctx.restore();
  ctx.restore();

  if (pumpHeld && nearestPool()) { ctx.strokeStyle = "#3aa6ff"; ctx.lineWidth = 3; ctx.globalAlpha = 0.5 + Math.sin(G.time * 12) * 0.3; ctx.beginPath(); ctx.arc(x, y, r + 10, 0, 6.28); ctx.stroke(); ctx.globalAlpha = 1; }
}

function drawParticle(p) {
  const a = clamp(p.life / p.max, 0, 1); const x = sx(p.x), y = sy(p.y);
  ctx.globalAlpha = a; ctx.fillStyle = p.c;
  if (p.kind === "star") { ctx.save(); ctx.translate(x, y); drawStar(0, 0, p.r + 2, (p.r + 2) / 2, 5); ctx.fill(); ctx.restore(); }
  else { ctx.beginPath(); ctx.arc(x, y, p.r, 0, 6.28); ctx.fill(); }
  ctx.globalAlpha = 1;
}
function drawFx() {
  for (const e of fx) {
    const a = clamp(e.life / e.max, 0, 1);
    if (e.kind === "boom") { ctx.globalAlpha = a * 0.7; ctx.strokeStyle = e.c; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(sx(e.x), sy(e.y), e.r, 0, 6.28); ctx.stroke(); ctx.globalAlpha = a * 0.2; ctx.fillStyle = e.c; ctx.fill(); ctx.globalAlpha = 1; }
    else if (e.kind === "arc") { ctx.globalAlpha = a; ctx.strokeStyle = e.c; ctx.lineWidth = 3; ctx.shadowColor = e.c; ctx.shadowBlur = 8; ctx.beginPath(); ctx.moveTo(sx(e.x1), sy(e.y1)); const mx = (e.x1 + e.x2) / 2 + rand(-12, 12), my = (e.y1 + e.y2) / 2 + rand(-12, 12); ctx.lineTo(sx(mx), sy(my)); ctx.lineTo(sx(e.x2), sy(e.y2)); ctx.stroke(); ctx.shadowBlur = 0; ctx.globalAlpha = 1; }
    else if (e.kind === "text") { ctx.globalAlpha = a; ctx.fillStyle = e.c; ctx.font = "bold 16px sans-serif"; ctx.textAlign = "center"; ctx.fillText(e.text, sx(e.x), sy(e.y)); ctx.globalAlpha = 1; }
  }
}
function drawStar(cx, cy, outer, inner, pts) { ctx.beginPath(); for (let i = 0; i < pts * 2; i++) { const rr = i % 2 ? inner : outer; const a = i / (pts * 2) * 6.28 - Math.PI / 2; ctx[i ? "lineTo" : "moveTo"](cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } ctx.closePath(); }

function drawBossBar(b) {
  const w = Math.min(W * 0.7, 520), x = (W - w) / 2, y = 132;
  ctx.fillStyle = "rgba(0,0,0,0.55)"; ctx.fillRect(x - 3, y - 3, w + 6, 18);
  ctx.fillStyle = "#5b1a22"; ctx.fillRect(x, y, w, 12);
  ctx.fillStyle = "#ff5a6b"; ctx.fillRect(x, y, w * clamp(b.hp / b.maxHp, 0, 1), 12);
  ctx.fillStyle = "#fff"; ctx.font = "bold 14px sans-serif"; ctx.textAlign = "center"; ctx.fillText("👑 " + b.name, W / 2, y - 7);
}

function drawMinimap() {
  const S = 104, x0 = (W - S) / 2, y0 = 10;
  const scx = S / WORLD.w, scy = S / WORLD.h;
  ctx.save();
  ctx.globalAlpha = 0.82; ctx.fillStyle = "#0a1622"; ctx.fillRect(x0, y0, S, S);
  ctx.strokeStyle = "rgba(58,166,255,0.6)"; ctx.lineWidth = 2; ctx.strokeRect(x0, y0, S, S);
  for (const p of pools) { ctx.fillStyle = p.empty ? "#445" : waterColorHex(p.color); ctx.beginPath(); ctx.arc(x0 + p.x * scx, y0 + p.y * scy, 3, 0, 6.28); ctx.fill(); }
  for (const e of enemies) { ctx.fillStyle = e.isBoss ? "#ff2040" : "#ff9020"; ctx.fillRect(x0 + e.x * scx - 1, y0 + e.y * scy - 1, e.isBoss ? 4 : 2, e.isBoss ? 4 : 2); }
  for (const c of chests) { const wt = c.requiredType && WATER_TYPES[c.requiredType]; ctx.fillStyle = wt ? wt.color : "#ffd24a"; const cs = c.requiredType ? 4 : 3; ctx.fillRect(x0 + c.x * scx - cs / 2, y0 + c.y * scy - cs / 2, cs, cs); }
  // view rect
  ctx.strokeStyle = "rgba(255,255,255,0.4)"; ctx.lineWidth = 1; ctx.strokeRect(x0 + cam.x * scx, y0 + cam.y * scy, W * scx, H * scy);
  ctx.fillStyle = "#fff"; ctx.fillRect(x0 + player.x * scx - 2, y0 + player.y * scy - 2, 4, 4);
  ctx.restore();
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
  if (G.state === "playing") update(dt);
  else if (G.state === "bosswarn") { updateParticles(dt); updateFx(dt); }
  else if (G.state === "book") { /* paused — no update */ }
  if (player) render();
}

/* ===========================================================================
   23. WIRE UP UI
   =========================================================================== */
document.getElementById("play-btn").onclick = () => { if (!actx) beep(440, 0.05); startGame(); };
document.getElementById("restart-btn").onclick = () => { startGame(); };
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
  window.__aqua = { get enemies() { return enemies; }, get player() { return player; }, get G() { return G; } };
}

rafId = requestAnimationFrame(loop);
})();
