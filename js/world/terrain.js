// Paints a scene's ground as pixel art, once per scene load.
//
// Each tile is painted from its type AND its neighbors, so paths get grassy
// edges, water gets a shoreline, the plaza gets a curb, fences join up and the
// tree line reads as one forest. The whole map is pre-rendered into a few
// animation frames (water ripples, flowers and tall grass sway) at ART pixels
// per tile; drawing is then a single scaled image per frame.
import { T } from "./tiles.js";
import { ART, PX, hash, makeCanvas, paintCanopy } from "../engine/pixel.js";

const FRAMES = 3;
const FRAME_TIME = 0.5; // seconds per animation frame
const ANIMATED = new Set([T.WATER, T.FLOWER, T.TALL_GRASS]);
// Ground that counts as "grass" for edge blending.
const GRASSY = new Set([T.GRASS, T.GRASS_DARK, T.FLOWER, T.TALL_GRASS, T.FENCE, T.TREES, T.HEDGE]);
const FLOORS = new Set([T.FLOOR_WOOD, T.FLOOR_TILE, T.RUG]);

const C = {
  grass: "#6dbb4f", grassDark: "#5aa543", grassLight: "#82c95e", grassShade: "#58a343",
  tuft: "#4a9638", tuftTip: "#93d86c", lip: "#4f9a3c",
  path: "#e6cf98", pathDark: "#cdb27a", pathLight: "#f3e2b5", pebble: "#b4955f", pathShade: "#c9ad74",
  bank: "#c9a96a", bankDark: "#8f7445",
  water: "#3d93d6", waterDeep: "#3584c7", wave: "#7cc1ef", waveTop: "#c4e8ff", foam: "#dff4ff", waterEdge: "#2a6ea8",
};

export function createTerrain(map) {
  const { tiles, w, h } = map;
  // Off-map counts as more of the nearest edge tile, so map borders get no edges.
  const at = (x, y) => tiles[Math.min(h - 1, Math.max(0, y))][Math.min(w - 1, Math.max(0, x))];
  const animated = tiles.some((row) => row.some((t) => ANIMATED.has(t)));

  const frames = [];
  for (let f = 0; f < (animated ? FRAMES : 1); f++) {
    const c = makeCanvas(w * ART, h * ART);
    const g = c.getContext("2d");
    for (let ty = 0; ty < h; ty++) for (let tx = 0; tx < w; tx++) paintBase(g, tiles[ty][tx], tx, ty, f, at);
    // second pass: things that spill over their own tile (canopies, fences, shadows)
    for (let ty = 0; ty < h; ty++) for (let tx = 0; tx < w; tx++) paintOver(g, tiles[ty][tx], tx, ty, f, at);
    frames.push(c);
  }

  return {
    draw(ctx, camera, time) {
      const img = frames[Math.floor(time / FRAME_TIME) % frames.length];
      ctx.drawImage(img, -camera.x, -camera.y, img.width * PX, img.height * PX);
    },
  };
}

// ---------------------------------------------------------------------------
const R = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };

function paintBase(g, t, tx, ty, f, at) {
  const ox = tx * ART, oy = ty * ART;
  const rnd = (i) => hash(tx, ty, i);
  switch (t) {
    case T.GRASS: case T.GRASS_DARK: case T.FENCE: case T.TREES:
      grass(g, ox, oy, tx, ty, at, t === T.GRASS_DARK || t === T.TREES); break;
    case T.FLOWER: grass(g, ox, oy, tx, ty, at); flowers(g, ox, oy, rnd, f); break;
    case T.TALL_GRASS: grass(g, ox, oy, tx, ty, at); tallGrass(g, ox, oy, f, tx, ty); break;
    case T.PATH: path(g, ox, oy, tx, ty, at, rnd); break;
    case T.WATER: water(g, ox, oy, tx, ty, at, f, rnd); break;
    case T.STONE: stone(g, ox, oy, tx, ty, at, rnd); break;
    case T.SAND: speckled(g, ox, oy, rnd, "#ecd9a6", "#d9c28a", "#f7ead0"); break;
    case T.DIRT: speckled(g, ox, oy, rnd, "#a87a4f", "#8e6440", "#bd9068"); break;
    case T.BRIDGE: bridge(g, ox, oy); break;
    case T.HEDGE: grass(g, ox, oy, tx, ty, at, true); hedge(g, ox, oy, at(tx, ty + 1) !== T.HEDGE, rnd); break;
    case T.FLOOR_WOOD: wood(g, ox, oy, tx, ty); break;
    case T.FLOOR_TILE: floorTile(g, ox, oy, tx, ty); break;
    case T.RUG: rug(g, ox, oy, tx, ty, at); break;
    case T.WALL: wallTop(g, ox, oy, tx, ty, at); break;
    case T.WALL_DARK: backWall(g, ox, oy); break;
    default: R(g, ox, oy, ART, ART, "#000");
  }
}

function paintOver(g, t, tx, ty, f, at) {
  const ox = tx * ART, oy = ty * ART;
  if (t === T.TREES) forestTree(g, ox, oy, tx, ty, at);
  else if (t === T.FENCE) fence(g, ox, oy, tx, ty, at);
  else if (t === T.WALL_DARK && FLOORS.has(at(tx, ty + 1))) {
    g.fillStyle = "rgba(40,20,10,0.22)"; g.fillRect(ox, oy + ART, ART, 4);
  }
}

// ---- outdoor ---------------------------------------------------------------
function grass(g, ox, oy, tx, ty, at, dark = false) {
  R(g, ox, oy, ART, ART, dark ? C.grassDark : C.grass);
  const n = (i) => hash(tx, ty, i + 100);
  // soft mottling
  for (let i = 0; i < 6; i++) {
    const x = Math.floor(n(i) * 28), y = Math.floor(n(i + 10) * 30);
    R(g, ox + x, oy + y, 3 + (i % 2), 2, i % 3 ? C.grassShade : C.grassLight);
  }
  // little tufts of blades
  for (let i = 0; i < 4; i++) {
    const x = 2 + Math.floor(n(i + 30) * 26), y = 3 + Math.floor(n(i + 40) * 26);
    R(g, ox + x, oy + y + 1, 1, 2, C.tuft);
    R(g, ox + x + 1, oy + y, 1, 3, C.tuft);
    R(g, ox + x + 2, oy + y + 1, 1, 2, C.tuft);
    R(g, ox + x + 1, oy + y - 1, 1, 1, C.tuftTip);
  }
  // the odd wildflower
  if (n(60) < 0.16) {
    const x = 4 + Math.floor(n(61) * 24), y = 4 + Math.floor(n(62) * 24);
    const col = n(63) < 0.5 ? "#ffffff" : "#ffe066";
    R(g, ox + x - 1, oy + y, 3, 1, col); R(g, ox + x, oy + y - 1, 1, 3, col);
    R(g, ox + x, oy + y, 1, 1, "#f0a030");
  }
  // sandy bank where grass meets water
  const bank = (side) => {
    if (side === "up") { R(g, ox, oy, ART, 3, C.bank); R(g, ox, oy + 3, ART, 1, C.bankDark); }
    if (side === "down") { R(g, ox, oy + ART - 3, ART, 3, C.bank); R(g, ox, oy + ART - 4, ART, 1, C.lip); }
    if (side === "left") { R(g, ox, oy, 3, ART, C.bank); R(g, ox + 3, oy, 1, ART, C.lip); }
    if (side === "right") { R(g, ox + ART - 3, oy, 3, ART, C.bank); R(g, ox + ART - 4, oy, 1, ART, C.lip); }
  };
  if (at(tx, ty - 1) === T.WATER) bank("up");
  if (at(tx, ty + 1) === T.WATER) bank("down");
  if (at(tx - 1, ty) === T.WATER) bank("left");
  if (at(tx + 1, ty) === T.WATER) bank("right");
}

function flowers(g, ox, oy, rnd, f) {
  const sets = [["#f05a5a", "#ffe066"], ["#ffffff", "#ffd03a"], ["#ffd84a", "#f08a3a"], ["#f38bd0", "#fff3a0"]];
  const [petal, eye] = sets[Math.floor(rnd(1) * sets.length)];
  for (const [bx, by] of [[7, 7], [23, 9], [9, 23], [24, 24], [16, 16]]) {
    const sway = (f === 1 && (bx + by) % 2) || (f === 2 && !((bx + by) % 2)) ? 1 : 0;
    const x = ox + bx + sway, y = oy + by;
    R(g, x - 1, y + 2, 1, 2, C.tuft); R(g, x, y + 2, 1, 3, C.tuft);   // stem + leaf
    R(g, x - 2, y, 5, 1, petal); R(g, x - 1, y - 1, 3, 3, petal); R(g, x, y - 2, 1, 5, petal);
    R(g, x, y, 1, 1, eye);
  }
}

function tallGrass(g, ox, oy, f, tx, ty) {
  const sway = [0, 1, -1][f];
  R(g, ox, oy, ART, ART, "#3d8f3a");
  g.save();
  g.beginPath(); g.rect(ox, oy, ART, ART); g.clip();   // keep blades on this tile
  // ~60 blades, back to front, each leaning with the wind frame
  const blades = [];
  for (let i = 0; i < 60; i++) blades.push([Math.floor(hash(tx, ty, i + 400) * 32), 4 + Math.floor(hash(tx, ty, i + 500) * 28), i]);
  blades.sort((p, q) => p[1] - q[1]);
  for (const [x, y, i] of blades) {
    const tall = 5 + (i % 4), lean = (i % 3 === 0 ? sway : 0);
    R(g, ox + x, oy + y - tall, 1, tall, i % 2 ? "#2f7d34" : "#358a38");
    R(g, ox + x + lean, oy + y - tall - 1, 1, 2, i % 5 ? "#5cb04c" : "#8fd46a");
  }
  g.restore();
}

function path(g, ox, oy, tx, ty, at, rnd) {
  R(g, ox, oy, ART, ART, C.path);
  for (let i = 0; i < 10; i++) {
    const x = Math.floor(rnd(i) * 31), y = Math.floor(rnd(i + 20) * 31);
    R(g, ox + x, oy + y, 1, 1, i % 2 ? C.pathDark : C.pathLight);
  }
  for (let i = 0; i < 2; i++) {
    const x = 3 + Math.floor(rnd(i + 40) * 25), y = 3 + Math.floor(rnd(i + 50) * 25);
    R(g, ox + x, oy + y, 2, 1, C.pebble); R(g, ox + x, oy + y - 1, 2, 1, C.pathLight);
  }
  grassEdges(g, ox, oy, tx, ty, at, C.pathShade);
}

// Grass lip over any side of a ground tile (path, sand...) that borders grass.
function grassEdges(g, ox, oy, tx, ty, at, shade) {
  const up = GRASSY.has(at(tx, ty - 1)), down = GRASSY.has(at(tx, ty + 1));
  const left = GRASSY.has(at(tx - 1, ty)), right = GRASSY.has(at(tx + 1, ty));
  const depth = (i, side) => 2 + (hash(tx * 37 + i, ty * 41 + side, 7) < 0.35 ? 1 : 0);
  for (let i = 0; i < ART; i++) {
    if (up) { const d = depth(i, 1); R(g, ox + i, oy, 1, d, C.grass); R(g, ox + i, oy + d, 1, 1, shade); }
    if (down) { const d = depth(i, 2); R(g, ox + i, oy + ART - d, 1, d, C.grass); R(g, ox + i, oy + ART - d, 1, 1, C.lip); }
    if (left) { const d = depth(i, 3); R(g, ox, oy + i, d, 1, C.grass); R(g, ox + d, oy + i, 1, 1, shade); }
    if (right) { const d = depth(i, 4); R(g, ox + ART - d, oy + i, d, 1, C.grass); R(g, ox + ART - d - 1, oy + i, 1, 1, shade); }
  }
  // rounded outer corners
  const corner = (cx, cy, sx, sy) => {
    for (let a = 0; a < 5; a++) for (let b = 0; b < 5 - a; b++) R(g, cx + sx * a, cy + sy * b, 1, 1, C.grass);
  };
  if (up && left) corner(ox, oy, 1, 1);
  if (up && right) corner(ox + ART - 1, oy, -1, 1);
  if (down && left) corner(ox, oy + ART - 1, 1, -1);
  if (down && right) corner(ox + ART - 1, oy + ART - 1, -1, -1);
  // small notches on inner corners
  const notch = (dx, dy, x, y) => {
    if (GRASSY.has(at(tx + dx, ty + dy)) && !GRASSY.has(at(tx + dx, ty)) && !GRASSY.has(at(tx, ty + dy))) {
      R(g, x, y, 2, 2, C.grass);
    }
  };
  notch(-1, -1, ox, oy); notch(1, -1, ox + ART - 2, oy); notch(-1, 1, ox, oy + ART - 2); notch(1, 1, ox + ART - 2, oy + ART - 2);
}

function water(g, ox, oy, tx, ty, at, f, rnd) {
  R(g, ox, oy, ART, ART, C.water);
  R(g, ox, oy + 8 + Math.floor(rnd(1) * 6), ART, 5, C.waterDeep);
  R(g, ox, oy + 22 + Math.floor(rnd(2) * 4), ART, 3, C.waterDeep);
  for (let i = 0; i < 3; i++) {
    const x = (Math.floor(rnd(i + 5) * 26) + f * 2) % 26, y = 4 + i * 9 + Math.floor(rnd(i + 9) * 3);
    R(g, ox + x, oy + y, 5, 1, C.wave); R(g, ox + x + 1, oy + y - 1, 3, 1, C.waveTop);
  }
  // shoreline: a dark bank shadow, then a line of foam that shimmers per frame
  const sides = [
    [at(tx, ty - 1), (i) => [ox + i, oy], (i, d) => [ox + i, oy + d]],
    [at(tx, ty + 1), (i) => [ox + i, oy + ART - 1], (i, d) => [ox + i, oy + ART - 1 - d]],
    [at(tx - 1, ty), (i) => [ox, oy + i], (i, d) => [ox + d, oy + i]],
    [at(tx + 1, ty), (i) => [ox + ART - 1, oy + i], (i, d) => [ox + ART - 1 - d, oy + i]],
  ];
  for (const [n, edge, inset] of sides) {
    if (n === T.WATER || n === T.BRIDGE) continue;
    for (let i = 0; i < ART; i++) {
      const [ex, ey] = edge(i); R(g, ex, ey, 1, 1, C.waterEdge);
      if ((i + f) % 3) { const [fx, fy] = inset(i, 2); R(g, fx, fy, 1, 1, C.foam); }
    }
  }
}

function stone(g, ox, oy, tx, ty, at, rnd) {
  for (let sy = 0; sy < 2; sy++) for (let sx = 0; sx < 2; sx++) {
    const x = ox + sx * 16, y = oy + sy * 16;
    R(g, x, y, 16, 16, rnd(sx + sy * 2) < 0.5 ? "#d2cdc2" : "#c8c2b6");
    R(g, x, y, 16, 1, "#e6e2d8"); R(g, x, y, 1, 16, "#e6e2d8");
    R(g, x, y + 15, 16, 1, "#9f998c"); R(g, x + 15, y, 1, 16, "#9f998c");
    if (rnd(sx + sy * 2 + 8) < 0.4) R(g, x + 4 + Math.floor(rnd(sx + 12) * 7), y + 5 + Math.floor(rnd(sy + 14) * 6), 2, 1, "#b3ada1");
  }
  // curb where the plaza meets anything else
  const curb = (x, y, w, h) => { R(g, x, y, w, h, "#8c867a"); };
  if (at(tx, ty - 1) !== T.STONE) { curb(ox, oy, ART, 2); R(g, ox, oy + 2, ART, 1, "#efebe2"); }
  if (at(tx, ty + 1) !== T.STONE) { curb(ox, oy + ART - 2, ART, 2); }
  if (at(tx - 1, ty) !== T.STONE) { curb(ox, oy, 2, ART); }
  if (at(tx + 1, ty) !== T.STONE) { curb(ox + ART - 2, oy, 2, ART); }
}

function speckled(g, ox, oy, rnd, base, dark, light) {
  R(g, ox, oy, ART, ART, base);
  for (let i = 0; i < 14; i++) {
    R(g, ox + Math.floor(rnd(i) * 31), oy + Math.floor(rnd(i + 30) * 31), 1 + (i % 3 === 0), 1, i % 2 ? dark : light);
  }
}

function bridge(g, ox, oy) {
  for (let i = 0; i < 5; i++) {
    R(g, ox, oy + i * 6 + 1, ART, 6, i % 2 ? "#b07b47" : "#a46f3e");
    R(g, ox, oy + i * 6 + 6, ART, 1, "#6e4523");
  }
  R(g, ox, oy, ART, 2, "#7a4e2a"); R(g, ox, oy + ART - 2, ART, 2, "#7a4e2a");
}

function hedge(g, ox, oy, front, rnd) {
  R(g, ox, oy, ART, front ? 22 : ART, "#3f8f3f");
  for (let i = 0; i < 6; i++) {
    const x = Math.floor(rnd(i) * 26), y = Math.floor(rnd(i + 10) * (front ? 16 : 26));
    R(g, ox + x, oy + y, 5, 3, "#5cb04c"); R(g, ox + x + 1, oy + y, 2, 1, "#8fd46a");
    R(g, ox + x + 2, oy + y + 3, 4, 2, "#2f7a35");
  }
  if (front) {
    R(g, ox, oy + 22, ART, 8, "#2a6b34");
    for (let x = 1; x < ART; x += 4) R(g, ox + x, oy + 23 + (x % 3), 2, 2, "#3a8a40");
    R(g, ox, oy + 30, ART, 2, C.lip);
  }
}

// Tree-line tile: a trunk if it's the forest's southern edge, then a big canopy
// that overlaps its neighbors so the whole line reads as one dense wood.
function forestTree(g, ox, oy, tx, ty, at) {
  const rnd = (i) => hash(tx, ty, i + 200);
  const edge = at(tx, ty + 1) !== T.TREES;
  const cx = ox + 16 + Math.round((rnd(0) - 0.5) * 4), cy = oy + 13 + Math.round(rnd(1) * 3);
  if (edge) {
    g.fillStyle = "rgba(30,70,25,0.35)";
    g.beginPath(); g.ellipse(cx, oy + ART + 1, 11, 3, 0, 0, Math.PI * 2); g.fill();
    R(g, cx - 3, oy + 20, 6, 12, "#7a4e2a"); R(g, cx - 3, oy + 20, 2, 12, "#5a3820"); R(g, cx + 2, oy + 22, 1, 8, "#9a6a3c");
  }
  paintCanopy(g, cx, cy, 16 + Math.round(rnd(2) * 2), rnd);
}

function fence(g, ox, oy, tx, ty, at) {
  const F = (x, y) => at(x, y) === T.FENCE;
  const horiz = F(tx - 1, ty) || F(tx + 1, ty) || !(F(tx, ty - 1) || F(tx, ty + 1));
  const W = "#f6f2e8", SH = "#cbc3b1", OL = "#5e574b";
  if (horiz) {
    const x0 = F(tx - 1, ty) ? 0 : 3, x1 = F(tx + 1, ty) ? ART : ART - 3;
    R(g, ox + x0, oy + 27, x1 - x0, 2, C.lip);                       // shadow on the grass
    for (const ry of [13, 20]) { R(g, ox + x0, oy + ry - 1, x1 - x0, 4, OL); R(g, ox + x0, oy + ry, x1 - x0, 2, "#e4ddcc"); }
    // pickets on an 8-px rhythm so spacing stays even from one tile to the next
    for (const x of [2, 10, 18, 26]) {
      if (x < x0 || x + 4 > x1) continue;
      R(g, ox + x - 1, oy + 8, 6, 19, OL);
      R(g, ox + x, oy + 9, 4, 17, W); R(g, ox + x + 3, oy + 10, 1, 16, SH);
      R(g, ox + x + 1, oy + 7, 2, 1, OL); R(g, ox + x + 1, oy + 8, 2, 1, W);
    }
  } else {
    // a vertical run, seen from above: posts joined by a rail
    R(g, ox + 14, oy, 4, ART, OL); R(g, ox + 15, oy, 2, ART, "#e4ddcc");
    for (const py of [4, 20]) { R(g, ox + 12, oy + py - 1, 8, 10, OL); R(g, ox + 13, oy + py, 6, 8, W); R(g, ox + 17, oy + py + 1, 2, 7, SH); }
  }
}

// ---- interior --------------------------------------------------------------
function wood(g, ox, oy, tx, ty) {
  for (let r = 0; r < 4; r++) {
    const n = (i) => hash(tx, ty * 4 + r, i + 300);
    const y = oy + r * 8;
    R(g, ox, y, ART, 8, ["#b07a48", "#a46f40", "#b8834f"][Math.floor(n(0) * 3)]);
    R(g, ox, y, ART, 1, "#c48e58");
    R(g, ox, y + 7, ART, 1, "#7d5230");
    R(g, ox + 4 + Math.floor(n(1) * 24), y + 1, 1, 6, "#7d5230");
    R(g, ox + Math.floor(n(2) * 26), y + 3 + Math.floor(n(3) * 3), 4, 1, "#9a6639");
  }
}

function floorTile(g, ox, oy, tx, ty) {
  for (let sy = 0; sy < 2; sy++) for (let sx = 0; sx < 2; sx++) {
    const x = ox + sx * 16, y = oy + sy * 16;
    const light = (tx * 2 + sx + ty * 2 + sy) % 2 === 0;
    R(g, x, y, 16, 16, light ? "#ebe4d2" : "#d6ccb4");
    R(g, x + 15, y, 1, 16, "#b8ad94"); R(g, x, y + 15, 16, 1, "#b8ad94");
    if (light) { R(g, x + 3, y + 3, 3, 1, "#faf6ea"); R(g, x + 3, y + 4, 1, 2, "#faf6ea"); }
  }
}

function rug(g, ox, oy, tx, ty, at) {
  R(g, ox, oy, ART, ART, "#a8324a");
  // diamond lattice
  for (let i = 0; i < ART; i += 2) {
    R(g, ox + ((i + tx * 32) % 16), oy + i, 1, 1, "#c4485f");
    R(g, ox + 15 - ((i + tx * 32) % 16) + 16 * ((i >> 4) & 1), oy + i, 1, 1, "#c4485f");
  }
  R(g, ox + 15, oy + 15, 2, 2, "#e0b04a");
  const border = (x, y, w, h, ix, iy, iw, ih) => { R(g, x, y, w, h, "#e0b04a"); R(g, ix, iy, iw, ih, "#7a2034"); };
  if (at(tx, ty - 1) !== T.RUG) border(ox, oy, ART, 4, ox, oy + 4, ART, 1);
  if (at(tx, ty + 1) !== T.RUG) border(ox, oy + ART - 4, ART, 4, ox, oy + ART - 5, ART, 1);
  if (at(tx - 1, ty) !== T.RUG) border(ox, oy, 4, ART, ox + 4, oy, 1, ART);
  if (at(tx + 1, ty) !== T.RUG) border(ox + ART - 4, oy, 4, ART, ox + ART - 5, oy, 1, ART);
}

function wallTop(g, ox, oy, tx, ty, at) {
  R(g, ox, oy, ART, ART, "#5e4230");
  for (let y = 3; y < ART; y += 8) R(g, ox + 2, oy + y, ART - 4, 1, "#553b2a");
  const lit = (x, y, w, h) => R(g, x, y, w, h, "#8a6448");
  if (FLOORS.has(at(tx, ty - 1))) lit(ox, oy, ART, 3);
  if (FLOORS.has(at(tx + 1, ty))) lit(ox + ART - 3, oy, 3, ART);
  if (FLOORS.has(at(tx - 1, ty))) lit(ox, oy, 3, ART);
  if (FLOORS.has(at(tx, ty + 1))) lit(ox, oy + ART - 3, ART, 3);
}

function backWall(g, ox, oy) {
  R(g, ox, oy, ART, 4, "#5e4230"); R(g, ox, oy + 3, ART, 1, "#8a6448");           // crown molding
  for (let x = 0; x < ART; x += 4) R(g, ox + x, oy + 4, 4, 17, (x / 4) % 2 ? "#e6d4b0" : "#dcc69c"); // wallpaper
  for (let x = 2; x < ART; x += 8) R(g, ox + x, oy + 9 + ((x >> 3) % 2) * 6, 1, 1, "#c3a877");
  R(g, ox, oy + 21, ART, 1, "#7d5230");                                           // chair rail
  R(g, ox, oy + 22, ART, 8, "#9a6639");                                           // wainscot
  R(g, ox + 2, oy + 23, 12, 6, "#8a5a33"); R(g, ox + 18, oy + 23, 12, 6, "#8a5a33");
  R(g, ox + 2, oy + 23, 12, 1, "#ad7a48"); R(g, ox + 18, oy + 23, 12, 1, "#ad7a48");
  R(g, ox, oy + 30, ART, 2, "#4e3526");                                           // baseboard
}
