// Procedural pixel-art buildings, used whenever a building has no PNG sprite.
//
// Art is in art pixels (32 per tile). y = 0 is the top of the building's
// footprint; the roof rises ROOF_UP pixels above that, so the player can walk
// "behind" it. The door is always bottom-center, matching the portal's door tile.
import { bake, hash } from "../engine/pixel.js";

export const ROOF_UP = 40;

const THEMES = {
  home: {
    roof: ["#f07d6e", "#d0574e", "#9c3a37"], wall: ["#f6ecd4", "#e2d3b2", "#c9b48c"],
    door: "#a0643a", trim: "#7a4a2a", box: "#f38bd0", chimney: true, beams: true,
  },
  workshop: {
    roof: ["#f4a75c", "#dd8436", "#a85e22"], wall: ["#c46a4e", "#a9563d", "#e3c9b0"],
    door: "#5f6b78", trim: "#3f4852", box: null, chimney: true, brick: true, garage: true,
  },
  library: {
    roof: ["#8f86e0", "#6b5fc7", "#4a3f96"], wall: ["#e2ddd0", "#c8c1b1", "#aaa292"],
    door: "#6b4a8a", trim: "#4a3566", box: null, blocks: true, columns: true, arched: true,
  },
  post: {
    roof: ["#62c08a", "#3f9a6a", "#2a6e4a"], wall: ["#fbfaf5", "#e4e1d6", "#c9c5b8"],
    door: "#3f6fb5", trim: "#2d4f85", box: "#ffd84a", stripe: "#e5484d",
  },
};

const cache = new Map();

// Returns a baked sprite plus the art offset of the footprint's top-left corner.
export function buildingArt(key, w, h) {
  const id = `${key}:${w}x${h}`;
  if (!cache.has(id)) {
    const W = w * 32, H = h * 32;
    const sprite = key === "garden"
      ? bake(W, H + ROOF_UP, (g) => greenhouse(g, W, H))
      : bake(W, H + ROOF_UP, (g) => house(g, W, H, THEMES[key] || THEMES.home, key));
    cache.set(id, { sprite, ax: 1, ay: ROOF_UP + 1 }); // +1: bake's outline padding
  }
  return cache.get(id);
}

const R = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };

function house(g, W, H, th, key) {
  const top = ROOF_UP;              // footprint top in canvas coords
  const wallTop = top + H - 44, base = top + H - 4;
  const [rl, rm, rd] = th.roof, [wl, wm, wd] = th.wall;

  // ---- walls ----
  R(g, 3, wallTop, W - 6, base - wallTop, wl);
  if (th.brick) {
    for (let y = wallTop + 2, r = 0; y < base; y += 4, r++) {
      R(g, 3, y + 3, W - 6, 1, wm);
      for (let x = 3 + (r % 2) * 4; x < W - 3; x += 8) R(g, x, y, 1, 3, wm);
    }
  }
  if (th.blocks) {
    for (let y = wallTop + 4, r = 0; y < base; y += 7, r++) {
      R(g, 3, y, W - 6, 1, wm);
      for (let x = 3 + (r % 2) * 9; x < W - 3; x += 18) R(g, x, y, 1, 7, wm);
    }
  }
  if (th.beams) {
    R(g, 3, wallTop + 2, W - 6, 2, th.trim);
    for (const x of [3, W / 2 - 14, W / 2 + 12, W - 6]) R(g, x, wallTop + 2, 3, base - wallTop - 2, th.trim);
  }
  if (th.stripe) R(g, 3, base - 10, W - 6, 3, th.stripe);
  R(g, 3, wallTop, 3, base - wallTop, wm); R(g, W - 6, wallTop, 3, base - wallTop, wm);   // corner shade
  R(g, 1, base, W - 2, 4, "#8c867a"); R(g, 1, base, W - 2, 1, "#b5afa3");               // foundation

  // ---- windows ----
  const winY = wallTop + 10, winW = 16, winH = 13;
  for (const wx of [9, W - 9 - winW]) {
    if (th.arched) {
      R(g, wx, winY - 3, winW, winH + 3, th.trim);
      g.fillStyle = th.trim; g.beginPath(); g.arc(wx + winW / 2, winY - 2, winW / 2, Math.PI, 0); g.fill();
      g.fillStyle = "#7ec3ea"; g.beginPath(); g.arc(wx + winW / 2, winY - 2, winW / 2 - 2, Math.PI, 0); g.fill();
    }
    R(g, wx - 1, winY - 1, winW + 2, winH + 2, th.trim);
    R(g, wx + 1, winY + 1, winW - 2, winH - 2, "#7ec3ea");
    R(g, wx + 1, winY + 1, winW - 2, 4, "#a8dcf5");
    R(g, wx + winW / 2 - 1, winY, 2, winH, th.trim); R(g, wx, winY + 6, winW, 2, th.trim);
    R(g, wx + 2, winY + 2, 2, 3, "#eaf8ff"); R(g, wx + 10, winY + 9, 1, 2, "#eaf8ff");
    R(g, wx - 2, winY + winH, winW + 4, 2, wd);                                          // sill
    if (th.box) {
      R(g, wx - 1, winY + winH + 2, winW + 2, 4, "#8a5a34");
      for (let i = 0; i < winW; i += 3) R(g, wx + i, winY + winH + (i % 2 ? 0 : 1), 2, 2, i % 6 ? th.box : "#5cb04c");
    }
  }

  // ---- door ----
  const dw = th.garage ? 22 : 15, dh = 23, dx = Math.round(W / 2 - dw / 2), dy = base - dh;
  if (th.columns) for (const cx of [dx - 7, dx + dw + 2]) { R(g, cx, wallTop + 4, 5, base - wallTop - 4, wl); R(g, cx + 3, wallTop + 4, 2, base - wallTop - 4, wd); R(g, cx - 1, wallTop + 3, 7, 2, wd); }
  R(g, dx - 2, dy - 2, dw + 4, dh + 2, th.trim);
  R(g, dx, dy, dw, dh, th.door);
  if (th.garage) {
    for (let y = dy + 3; y < base; y += 4) R(g, dx, y, dw, 1, th.trim);
  } else {
    R(g, dx + 2, dy + 2, dw - 4, 7, shade(th.door, 1.2)); R(g, dx + 2, dy + 12, dw - 4, 8, shade(th.door, 1.2));
    R(g, dx + dw - 4, dy + 12, 2, 2, "#ffd84a");                                          // knob
  }
  R(g, dx - 3, base, dw + 6, 3, "#a39d90");                                              // step

  // ---- roof ----
  const roofTop = 4, roofBot = wallTop + 4;
  R(g, 0, roofTop, W, roofBot - roofTop, rm);
  for (let y = roofTop + 4, r = 0; y < roofBot - 2; y += 5, r++) {
    R(g, 1, y, W - 2, 1, rd);                                                             // shingle rows
    for (let x = 2 + (r % 2) * 3; x < W - 2; x += 6) R(g, x, y - 3, 1, 3, shade(rm, 0.85));
    for (let x = 2 + (r % 2) * 3; x < W - 2; x += 12) R(g, x + 1, y - 4, 3, 1, rl);
  }
  R(g, 0, roofTop, W, 3, rl); R(g, 0, roofTop + 3, W, 1, rd);                            // ridge
  R(g, 0, roofTop, 2, roofBot - roofTop, rd); R(g, W - 2, roofTop, 2, roofBot - roofTop, rd);
  R(g, 0, roofBot - 3, W, 3, rd); R(g, 3, roofBot, W - 6, 2, "rgba(40,20,10,0.35)");     // eave + shadow
  if (th.chimney) {
    const cx = key === "workshop" ? 14 : W - 26;
    R(g, cx, 0, 9, 16, "#9c4f3d"); R(g, cx, 0, 9, 3, "#6d6a66"); R(g, cx + 6, 3, 3, 13, "#7a3b2e");
    for (let y = 6; y < 16; y += 4) R(g, cx, y, 9, 1, "#7a3b2e");
  }
  if (key === "library") {                                                                // pediment over the door
    g.fillStyle = wl; g.beginPath(); g.moveTo(W / 2 - 16, roofBot - 2); g.lineTo(W / 2, roofBot - 14); g.lineTo(W / 2 + 16, roofBot - 2); g.fill();
    R(g, W / 2 - 1, roofBot - 9, 2, 2, wd);
  }
}

function greenhouse(g, W, H) {
  const top = ROOF_UP, base = top + H - 4, wallTop = top + H - 42;
  const FRAME = "#f4f2ea", RIB = "#d9e4de";
  const glass = (x, y, w, h, i) => {
    R(g, x, y, w, h, hash(x, y, i) < 0.5 ? "#a6dcef" : "#93d0e8");
    R(g, x + 1, y + 1, 2, Math.min(h - 2, 5), "#e8f8ff");
  };
  // ---- glass walls with plants behind them ----
  R(g, 3, wallTop, W - 6, base - wallTop, "#93d0e8");
  for (let x = 3; x < W - 3; x += 12) for (let y = wallTop; y < base; y += 12) glass(x, y, 12, 12, 1);
  for (let i = 0; i < 10; i++) {
    const x = 5 + i * ((W - 14) / 9), y = base - 9 - (i % 3) * 3;
    g.fillStyle = i % 2 ? "#3f9a3e" : "#5cb04c";
    g.beginPath(); g.arc(x + 2, y, 6, 0, Math.PI * 2); g.fill();
    R(g, x, y - 3, 2, 2, i % 3 === 0 ? "#f05a5a" : i % 3 === 1 ? "#ffd84a" : "#8fd46a");
  }
  for (let x = 3; x <= W - 3; x += 12) R(g, x - 1, wallTop, 2, base - wallTop, FRAME);
  for (let y = wallTop; y <= base; y += 12) R(g, 2, y - 1, W - 4, 2, FRAME);
  R(g, 2, base - 5, W - 4, 5, "#a0643a"); R(g, 2, base - 5, W - 4, 1, "#c48e58");   // planters
  const dx = W / 2 - 9;                                                             // glass door
  R(g, dx - 1, base - 25, 20, 25, FRAME); glass(dx + 1, base - 23, 16, 22, 3); R(g, dx + 8, base - 23, 2, 22, FRAME);
  R(g, dx - 3, base, 24, 3, "#a39d90"); R(g, 1, base, W - 2, 4, "#8c867a");

  // ---- hipped glass roof: narrower at the ridge ----
  const roofTop = 16, roofBot = wallTop + 2, inset = 14;
  g.save();
  g.beginPath();
  g.moveTo(inset, roofTop); g.lineTo(W - inset, roofTop); g.lineTo(W, roofBot); g.lineTo(0, roofBot); g.closePath();
  g.clip();
  for (let x = 0; x < W; x += 10) for (let y = roofTop; y < roofBot; y += 9) glass(x, y, 10, 9, 2);
  for (let y = roofTop + 9; y < roofBot; y += 9) R(g, 0, y - 1, W, 2, RIB);
  for (let i = 0; i <= 8; i++) {                                                     // ribs fan out to the eave
    const tx = inset + (W - 2 * inset) * (i / 8), bx = W * (i / 8);
    g.strokeStyle = FRAME; g.lineWidth = 2;
    g.beginPath(); g.moveTo(tx, roofTop); g.lineTo(bx, roofBot); g.stroke();
  }
  g.restore();
  R(g, inset - 1, roofTop - 3, W - 2 * inset + 2, 4, "#dcd8cc");                     // ridge cap
  R(g, W / 2 - 5, roofTop - 9, 10, 7, FRAME); R(g, W / 2 - 3, roofTop - 7, 6, 4, "#93d0e8"); // vent
  R(g, 0, roofBot - 1, W, 3, "#cfcabd");
  R(g, 3, roofBot + 2, W - 6, 2, "rgba(40,60,70,0.3)");
}

// Lighten (>1) or darken (<1) a #rrggbb color.
function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const c = (v) => Math.max(0, Math.min(255, Math.round(v * k)));
  return `rgb(${c(n >> 16)},${c((n >> 8) & 255)},${c(n & 255)})`;
}
