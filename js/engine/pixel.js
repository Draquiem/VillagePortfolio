// Pixel-art helpers shared by the terrain, buildings, people and objects.
//
// Everything procedural is painted in "art pixels" — ART per tile (so one art
// pixel = TILE / ART screen pixels) — into small offscreen canvases, then drawn
// scaled up with smoothing off. That keeps every edge crisp and every pixel the
// same size, like hand-drawn pixel art, instead of anti-aliased vector shapes.
import { TILE } from "../world/tiles.js";

export const ART = 32;            // art pixels per tile
export const PX = TILE / ART;     // screen pixels per art pixel

// Deterministic per-tile noise in [0, 1): same inputs, same texture every load.
export function hash(x, y, seed = 0) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function makeCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}

// Paint a w×h art-pixel sprite with `paint(ctx)`, then make it read as pixel art:
// alpha is snapped to fully on/off (no soft vector edges) and, with `outline`, a
// one-pixel dark outline is traced around the shape in a shade of its own colors.
export function bake(w, h, paint, { outline = true } = {}) {
  const pad = outline ? 1 : 0;
  const c = makeCanvas(w + pad * 2, h + pad * 2);
  const g = c.getContext("2d");
  g.translate(pad, pad);
  paint(g);
  const img = g.getImageData(0, 0, c.width, c.height);
  const d = img.data;
  for (let i = 3; i < d.length; i += 4) d[i] = d[i] < 100 ? 0 : 255;
  if (outline) traceOutline(d, c.width, c.height);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.putImageData(img, 0, 0);
  return c;
}

function traceOutline(d, w, h) {
  const solid = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) solid[i] = d[i * 4 + 3] ? 1 : 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (solid[i]) continue;
      // darkest-looking solid neighbor gives the outline its hue
      let src = -1;
      if (x > 0 && solid[i - 1]) src = i - 1;
      else if (x < w - 1 && solid[i + 1]) src = i + 1;
      else if (y > 0 && solid[i - w]) src = i - w;
      else if (y < h - 1 && solid[i + w]) src = i + w;
      if (src < 0) continue;
      d[i * 4] = d[src * 4] * 0.28;
      d[i * 4 + 1] = d[src * 4 + 1] * 0.28;
      d[i * 4 + 2] = d[src * 4 + 2] * 0.3 + 10;
      d[i * 4 + 3] = 255;
    }
  }
}

// Draw a baked sprite so that its art pixel (ax, ay) lands on screen (sx, sy).
export function blit(ctx, sprite, sx, sy, ax = 0, ay = 0) {
  ctx.drawImage(sprite, Math.round(sx - ax * PX), Math.round(sy - ay * PX), sprite.width * PX, sprite.height * PX);
}

// Soft oval ground shadow, drawn straight onto the screen (in screen pixels).
export function shadow(ctx, cx, cy, rx, ry, alpha = 0.22) {
  ctx.fillStyle = `rgba(20,40,20,${alpha})`;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

// A rounded, shaded leafy canopy (used by trees, the forest border and bushes).
// `rnd(i)` supplies deterministic noise so each canopy looks a little different.
export function paintCanopy(g, cx, cy, r, rnd, pal = LEAF) {
  const disc = (x, y, rr, color) => {
    g.fillStyle = color;
    g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.fill();
  };
  disc(cx, cy, r, pal.dark);
  disc(cx - r * 0.12, cy - r * 0.14, r * 0.86, pal.mid);
  // leaf clumps
  for (let i = 0; i < 7; i++) {
    const a = rnd(i) * Math.PI * 2, d = r * (0.25 + rnd(i + 20) * 0.45);
    disc(cx + Math.cos(a) * d - r * 0.1, cy + Math.sin(a) * d - r * 0.15, r * 0.3, i % 2 ? pal.mid : pal.light);
  }
  disc(cx - r * 0.32, cy - r * 0.38, r * 0.34, pal.light);
  disc(cx - r * 0.38, cy - r * 0.46, r * 0.14, pal.shine);
  // shade the lower-right rim
  g.fillStyle = pal.dark;
  for (let i = 0; i < 5; i++) {
    const a = 0.2 + i * 0.32;
    g.fillRect(Math.round(cx + Math.cos(a) * r * 0.78), Math.round(cy + Math.sin(a) * r * 0.78), 2, 2);
  }
}

export const LEAF = { dark: "#2a6b34", mid: "#3f8f3f", light: "#5cb04c", shine: "#8fd46a" };
