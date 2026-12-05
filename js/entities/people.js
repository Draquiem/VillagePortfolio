// Procedural pixel-art people: villagers, and the player whenever a facing has no
// PNG. Each sprite is ART_W × ART_H art pixels, feet at the bottom, baked once per
// palette / facing / walk frame.
import { bake } from "../engine/pixel.js";

export const ART_W = 18;
export const ART_H = 28;

const cache = new Map();

// frame: 0 = standing, 1 = step A, 2 = step B
export function personSprite(pal, facing, frame = 0) {
  const id = `${pal.skin}${pal.hair}${pal.shirt}${pal.pants}${pal.shoes}${pal.hat || ""}|${facing}|${frame}`;
  if (!cache.has(id)) cache.set(id, bake(ART_W, ART_H, (g) => paint(g, pal, facing, frame)));
  return cache.get(id);
}

const R = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };

function paint(g, p, facing, frame) {
  const side = facing === "left" || facing === "right";
  const stepL = frame === 1 ? -1 : frame === 2 ? 1 : 0; // leg offsets while walking
  // ---- legs & shoes ----
  if (side) {
    const fwd = frame === 0 ? 0 : 2;
    R(g, 7 - fwd / 2, 21, 3, 5, p.pants); R(g, 8 + fwd / 2, 21, 3, 5, darker(p.pants));
    R(g, 6 - fwd / 2, 25, 4, 2, p.shoes); R(g, 8 + fwd / 2, 25, 4, 2, p.shoes);
  } else {
    R(g, 5, 21, 3, 5 + stepL, p.pants); R(g, 10, 21, 3, 5 - stepL, p.pants);
    R(g, 5, 25 + stepL, 3, 2, p.shoes); R(g, 10, 25 - stepL, 3, 2, p.shoes);
  }
  // ---- body ----
  R(g, 4, 14, 10, 8, p.shirt);
  R(g, 4, 20, 10, 2, darker(p.shirt));
  if (!side) {
    const sw = frame === 0 ? 0 : (frame === 1 ? 1 : -1);
    R(g, 2, 15 + sw, 2, 5, p.shirt); R(g, 14, 15 - sw, 2, 5, p.shirt);     // arms
    R(g, 2, 20 + sw, 2, 2, p.skin); R(g, 14, 20 - sw, 2, 2, p.skin);       // hands
    if (facing === "down") { R(g, 8, 14, 2, 3, lighter(p.shirt)); }       // collar
  } else {
    const ax = facing === "left" ? 7 : 9, sw = frame === 0 ? 0 : 1;
    R(g, ax, 15, 2, 5, darker(p.shirt)); R(g, ax + (facing === "left" ? -sw : sw), 20, 2, 2, p.skin);
  }
  // ---- head ----
  R(g, 3, 3, 12, 11, p.skin);
  R(g, 3, 12, 12, 2, darker(p.skin));
  // hair
  R(g, 2, 1, 14, 5, p.hair);
  if (facing === "up") R(g, 2, 1, 14, 12, p.hair);
  else if (facing === "down") { R(g, 2, 5, 2, 5, p.hair); R(g, 14, 5, 2, 5, p.hair); R(g, 5, 5, 4, 2, p.hair); }
  else if (facing === "left") { R(g, 10, 1, 6, 11, p.hair); R(g, 2, 5, 3, 2, p.hair); }
  else { R(g, 2, 1, 6, 11, p.hair); R(g, 13, 5, 3, 2, p.hair); }
  R(g, 5, 1, 5, 1, lighter(p.hair));
  if (p.hat) { R(g, 2, 0, 14, 4, p.hat); R(g, facing === "left" ? 0 : facing === "right" ? 8 : 2, 3, facing === "up" ? 0 : 10, 2, darker(p.hat)); }
  // face
  const eye = "#22202c";
  if (facing === "down") {
    R(g, 6, 8, 2, 3, eye); R(g, 10, 8, 2, 3, eye);
    R(g, 6, 8, 1, 1, "#ffffff"); R(g, 10, 8, 1, 1, "#ffffff");
    R(g, 4, 11, 2, 1, "#f2a09a"); R(g, 12, 11, 2, 1, "#f2a09a");
  } else if (facing === "left") {
    R(g, 5, 8, 2, 3, eye); R(g, 5, 8, 1, 1, "#ffffff"); R(g, 3, 11, 2, 1, "#f2a09a");
  } else if (facing === "right") {
    R(g, 11, 8, 2, 3, eye); R(g, 12, 8, 1, 1, "#ffffff"); R(g, 13, 11, 2, 1, "#f2a09a");
  }
}

function scale(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const c = (v) => Math.max(0, Math.min(255, Math.round(v * k)));
  return "#" + [c(n >> 16), c((n >> 8) & 255), c(n & 255)].map((v) => v.toString(16).padStart(2, "0")).join("");
}
const darker = (hex) => scale(hex, 0.78);
const lighter = (hex) => scale(hex, 1.2);
