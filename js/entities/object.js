import { TILE } from "../world/tiles.js";
import { facingTile } from "./interact.js";
import { bake, blit, shadow, hash, paintCanopy, PX } from "../engine/pixel.js";

// An object is a pixel-art thing that stands on the ground: trees, lamps, and
// furniture. It has a one-tile solid base (used for collision + feet-y depth
// sort) and art that may extend UP from that base, so the player can walk
// "behind" tree canopies, bookshelves, etc.
//
// Give an object `content` to make it interactable: standing in front of it and
// pressing E opens that content in the dialogue box. Without `content` it's pure
// decoration. Authoring uses tile coords: { type, tx, ty, name?, content? }.
//
// Art is authored in a 32-unit tile space: render(ctx, sx, sy, frame, variant)
// paints into a box w×h whose bottom sits on the tile's bottom edge. Each look is
// baked once into a crisp, outlined pixel sprite (engine/pixel.js). Optional:
//   frames   — animation frames (render gets frame 0..frames-1)
//   variants — alternate looks; each placed object picks one from its position
//   light    — [x, y, radius] glow drawn over the sprite (lamps)

const R = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };

const DEFS = {
  // ---- outdoor ----
  tree: {
    w: 30, h: 8, variants: 3,
    render(g, sx, sy, _f, v) {
      const cx = sx + 15, baseY = sy + 8, rnd = (i) => hash(v, 7, i);
      R(g, cx - 4, baseY - 16, 8, 15, "#7a4e2a"); R(g, cx - 4, baseY - 16, 3, 15, "#5a3820");
      R(g, cx + 2, baseY - 12, 1, 8, "#9a6a3c");
      R(g, cx - 6, baseY - 3, 3, 3, "#7a4e2a"); R(g, cx + 3, baseY - 3, 3, 3, "#5a3820");
      paintCanopy(g, cx + (v - 1) * 2, baseY - 40, 11 + v, (i) => rnd(i + 50));
      paintCanopy(g, cx, baseY - 26, 15, rnd);
    },
  },
  lamp: {
    w: 10, h: 6, light: [5, -24, 46],
    render(g, sx, sy) {
      const cx = sx + 5, baseY = sy + 6;
      R(g, cx - 4, baseY - 4, 8, 4, "#34363c"); R(g, cx - 3, baseY - 5, 6, 1, "#4a4d55");
      R(g, cx - 1, baseY - 26, 3, 22, "#34363c"); R(g, cx, baseY - 26, 1, 22, "#5a5e68");
      R(g, cx - 5, baseY - 36, 11, 2, "#34363c"); R(g, cx - 3, baseY - 38, 7, 2, "#34363c");
      R(g, cx - 4, baseY - 34, 9, 8, "#34363c");
      R(g, cx - 3, baseY - 33, 7, 6, "#ffe48a"); R(g, cx - 2, baseY - 33, 2, 5, "#fff8d0");
      R(g, cx - 4, baseY - 27, 9, 1, "#4a4d55");
    },
  },
  bench: {
    w: 40, h: 12,
    render(g, sx, sy) {
      const baseY = sy + 12;
      R(g, sx + 3, baseY - 7, 3, 7, "#4a3a30"); R(g, sx + 34, baseY - 7, 3, 7, "#4a3a30");
      R(g, sx + 1, baseY - 18, 38, 3, "#b07a48"); R(g, sx + 1, baseY - 14, 38, 3, "#a46f40");
      R(g, sx + 1, baseY - 18, 38, 1, "#c99560");
      R(g, sx + 3, baseY - 15, 2, 6, "#4a3a30"); R(g, sx + 35, baseY - 15, 2, 6, "#4a3a30");
      R(g, sx, baseY - 10, 40, 4, "#b8834f"); R(g, sx, baseY - 10, 40, 1, "#d39b62"); R(g, sx, baseY - 7, 40, 1, "#8a5a34");
    },
  },
  fountain: {
    w: 30, h: 16, frames: 3,
    render(g, sx, sy, f) {
      const cx = sx + 15, baseY = sy + 16;
      const oval = (x, y, rx, ry, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fill(); };
      oval(cx, baseY - 6, 15, 7, "#9c968a"); R(g, cx - 15, baseY - 7, 30, 4, "#9c968a");
      oval(cx, baseY - 8, 15, 6, "#d6d1c6");
      oval(cx, baseY - 8, 12, 4, "#3d93d6");
      R(g, cx - 9 + f * 3, baseY - 9, 4, 1, "#9fd4f5"); R(g, cx + 2 - f * 2, baseY - 7, 3, 1, "#9fd4f5");
      R(g, cx - 2, baseY - 18, 4, 10, "#bdb7aa"); R(g, cx + 1, baseY - 18, 1, 10, "#9c968a");
      oval(cx, baseY - 18, 5, 2, "#d6d1c6"); oval(cx, baseY - 18, 3, 1, "#3d93d6");
      const h = [6, 8, 7][f];
      R(g, cx - 1, baseY - 18 - h, 2, h, "#cfeeff"); R(g, cx, baseY - 18 - h, 1, h - 2, "#ffffff");
      R(g, cx - 3 - (f % 2), baseY - 20 - h / 2, 1, 2, "#cfeeff"); R(g, cx + 3 + (f % 2), baseY - 20 - h / 2, 1, 2, "#cfeeff");
    },
  },
  sign: {
    w: 22, h: 6,
    render(g, sx, sy) {
      const cx = sx + 11, baseY = sy + 6;
      R(g, cx - 8, baseY - 9, 3, 9, "#6b4220"); R(g, cx + 5, baseY - 9, 3, 9, "#6b4220");
      R(g, cx - 11, baseY - 22, 22, 14, "#c08850"); R(g, cx - 11, baseY - 22, 22, 2, "#d9a56a");
      R(g, cx - 11, baseY - 10, 22, 2, "#8a5a34");
      R(g, cx - 7, baseY - 18, 14, 1, "#6b4220"); R(g, cx - 7, baseY - 15, 10, 1, "#6b4220"); R(g, cx - 7, baseY - 12, 12, 1, "#6b4220");
    },
  },
  bush: {
    w: 22, h: 10, variants: 2,
    render(g, sx, sy, _f, v) {
      const cx = sx + 11, baseY = sy + 10;
      paintCanopy(g, cx, baseY - 8, 10, (i) => hash(v, 3, i));
      if (v) for (const [x, y] of [[-4, -10], [3, -7], [-1, -4], [5, -12]]) R(g, cx + x, baseY + y, 2, 2, "#e5484d");
    },
  },
  crate: {
    w: 20, h: 18,
    render(g, sx, sy) {
      const left = sx + 1, top = sy + 2;
      R(g, left, top, 18, 16, "#b07a48"); R(g, left, top, 18, 2, "#c99560");
      for (const y of [5, 10]) R(g, left, top + y, 18, 1, "#8a5a34");
      R(g, left, top, 2, 16, "#8a5a34"); R(g, left + 16, top, 2, 16, "#8a5a34");
      R(g, left, top + 14, 18, 2, "#6b4220");
    },
  },
  flowerpot: {
    w: 14, h: 12,
    render(g, sx, sy) {
      const cx = sx + 7, baseY = sy + 12;
      R(g, cx - 4, baseY - 6, 8, 6, "#c46a3a"); R(g, cx - 5, baseY - 8, 10, 2, "#d9844f"); R(g, cx + 2, baseY - 6, 2, 6, "#9c4f2a");
      R(g, cx - 4, baseY - 11, 8, 3, "#3f8f3f"); R(g, cx - 2, baseY - 13, 2, 2, "#5cb04c");
      for (const [x, y, c] of [[-4, -13, "#f05a5a"], [1, -15, "#ffd84a"], [3, -12, "#f38bd0"]]) {
        R(g, cx + x, baseY + y, 3, 3, c); R(g, cx + x + 1, baseY + y + 1, 1, 1, "#fff3a0");
      }
    },
  },

  // ---- interior ----
  bed: {
    w: 28, h: 18,
    render(ctx, sx, sy) {
      const left = sx + 1, top = sy + 2;
      ctx.fillStyle = "#6b4220"; ctx.fillRect(left, top, 26, 16);
      ctx.fillStyle = "#d8cfc0"; ctx.fillRect(left + 2, top + 2, 22, 12);
      ctx.fillStyle = "#e53170"; ctx.fillRect(left + 2, top + 7, 22, 7);
      ctx.fillStyle = "rgba(255,255,255,0.15)"; ctx.fillRect(left + 2, top + 7, 22, 1.5);
      ctx.fillStyle = "#ffffff"; ctx.fillRect(left + 3, top + 2, 8, 5);
    },
  },
  bookshelf: {
    w: 26, h: 26,
    render(ctx, sx, sy) {
      const left = sx + 2;
      ctx.fillStyle = "#5b3a1f"; ctx.fillRect(left, sy + 2, 22, 24);
      const books = ["#e53170", "#ff8906", "#2cb67d", "#7f5af0", "#3a7ca5", "#ffd23f"];
      const widths = [3, 2, 4, 3, 2, 3, 2];
      for (let r = 0; r < 3; r++) {
        const ry = sy + 4 + r * 8;
        let bx = left + 2, i = 0;
        for (const w of widths) {
          if (bx + w > left + 20) break;
          ctx.fillStyle = books[(r * 7 + i) % books.length];
          ctx.fillRect(bx, ry, w, 6);
          bx += w + 1; i++;
        }
        ctx.fillStyle = "#3a2614"; ctx.fillRect(left, ry + 6, 22, 1.5);
      }
    },
  },
  desk: {
    w: 26, h: 14,
    render(ctx, sx, sy) {
      const left = sx + 2, baseY = sy + 14;
      ctx.fillStyle = "#5b3a1f";
      ctx.fillRect(left + 1, baseY - 8, 2.5, 8);
      ctx.fillRect(left + 19, baseY - 8, 2.5, 8);
      ctx.fillStyle = "#8b5a2b"; ctx.fillRect(left, baseY - 12, 22, 4);
      ctx.fillStyle = "#6b4220"; ctx.fillRect(left, baseY - 12, 22, 1.5);
      ctx.fillStyle = "#7a4a22"; ctx.fillRect(left + 12, baseY - 8, 9, 6);
      ctx.fillStyle = "#3a2614"; ctx.fillRect(left + 15, baseY - 5, 3, 1.5);
    },
  },
  computer: {
    w: 20, h: 16,
    render(ctx, sx, sy) {
      const cx = sx + 10, baseY = sy + 16;
      ctx.fillStyle = "#8b5a2b"; ctx.fillRect(cx - 9, baseY - 5, 18, 3);
      ctx.fillStyle = "#5b3a1f"; ctx.fillRect(cx - 8, baseY - 2, 2, 2); ctx.fillRect(cx + 6, baseY - 2, 2, 2);
      ctx.fillStyle = "#2c2c34"; ctx.fillRect(cx - 7, baseY - 16, 14, 10);
      ctx.fillStyle = "#3a86ff"; ctx.fillRect(cx - 5, baseY - 14, 10, 6);
      ctx.fillStyle = "rgba(255,255,255,0.5)"; ctx.fillRect(cx - 5, baseY - 14, 4, 1);
      ctx.fillStyle = "#2c2c34"; ctx.fillRect(cx - 1, baseY - 6, 2, 2);
    },
  },
  plant: {
    w: 16, h: 14,
    render(ctx, sx, sy) {
      const cx = sx + 8, baseY = sy + 14;
      ctx.fillStyle = "#b5651d"; ctx.fillRect(cx - 4, baseY - 5, 8, 5);
      ctx.fillStyle = "#2c5e1a";
      ctx.beginPath(); ctx.ellipse(cx - 3, baseY - 9, 2.5, 6, -0.3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(cx + 3, baseY - 9, 2.5, 6, 0.3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#3d7d2c";
      ctx.beginPath(); ctx.ellipse(cx, baseY - 12, 2.5, 7, 0, 0, Math.PI * 2); ctx.fill();
    },
  },
  painting: {
    w: 20, h: 16,
    render(ctx, sx, sy) {
      const cx = sx + 10;
      ctx.fillStyle = "#caa15a"; ctx.fillRect(cx - 9, sy, 18, 14);
      ctx.fillStyle = "#7ec8e3"; ctx.fillRect(cx - 7, sy + 2, 14, 6);
      ctx.fillStyle = "#4f9d3a"; ctx.fillRect(cx - 7, sy + 8, 14, 4);
      ctx.fillStyle = "#ffd23f"; ctx.beginPath(); ctx.arc(cx + 4, sy + 5, 1.8, 0, Math.PI * 2); ctx.fill();
    },
  },
  trophy: {
    w: 14, h: 16,
    render(ctx, sx, sy) {
      const cx = sx + 7, baseY = sy + 16;
      ctx.fillStyle = "#6b4220"; ctx.fillRect(cx - 4, baseY - 3, 8, 3);
      ctx.fillStyle = "#caa15a";
      ctx.beginPath();
      ctx.moveTo(cx - 5, baseY - 12); ctx.quadraticCurveTo(cx, baseY - 3, cx + 5, baseY - 12);
      ctx.closePath(); ctx.fill();
      ctx.fillRect(cx - 1.5, baseY - 6, 3, 3);
      ctx.strokeStyle = "#caa15a"; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(cx - 5, baseY - 13, 2, 0, Math.PI); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx + 5, baseY - 13, 2, 0, Math.PI); ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.4)"; ctx.fillRect(cx - 2, baseY - 12, 1.5, 4);
    },
  },
  table: {
    w: 26, h: 14,
    render(ctx, sx, sy) {
      const left = sx + 2, baseY = sy + 14;
      ctx.fillStyle = "#5b3a1f";
      ctx.fillRect(left + 2, baseY - 7, 2.5, 7);
      ctx.fillRect(left + 18, baseY - 7, 2.5, 7);
      ctx.fillStyle = "#9c6b3a"; ctx.fillRect(left, baseY - 10, 22, 4);
      ctx.fillStyle = "rgba(255,255,255,0.1)"; ctx.fillRect(left, baseY - 10, 22, 1.5);
    },
  },
  chair: {
    w: 14, h: 16,
    render(ctx, sx, sy) {
      const left = sx + 3, baseY = sy + 16;
      ctx.fillStyle = "#6b4220";
      ctx.fillRect(left, baseY - 14, 2.5, 14);
      ctx.fillRect(left, baseY - 14, 8, 2.5);
      ctx.fillStyle = "#8b5a2b"; ctx.fillRect(left, baseY - 7, 8, 3);
      ctx.fillStyle = "#6b4220"; ctx.fillRect(left + 6, baseY - 4, 2, 4);
    },
  },
  counter: {
    w: 28, h: 16,
    render(ctx, sx, sy) {
      const left = sx + 1, baseY = sy + 16;
      ctx.fillStyle = "#7a4a22"; ctx.fillRect(left, baseY - 12, 26, 12);
      ctx.fillStyle = "#9c6b3a"; ctx.fillRect(left - 1, baseY - 14, 28, 3);
      ctx.strokeStyle = "rgba(0,0,0,0.2)"; ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(left + 9, baseY - 11); ctx.lineTo(left + 9, baseY);
      ctx.moveTo(left + 18, baseY - 11); ctx.lineTo(left + 18, baseY);
      ctx.stroke();
    },
  },
  mailbox: {
    w: 14, h: 18,
    render(ctx, sx, sy) {
      const cx = sx + 7, baseY = sy + 18;
      ctx.fillStyle = "#5b3a1f"; ctx.fillRect(cx - 1.5, baseY - 9, 3, 9);
      ctx.fillStyle = "#2cb67d"; ctx.fillRect(cx - 6, baseY - 18, 12, 9);
      ctx.fillStyle = "#1f8f63"; ctx.fillRect(cx - 6, baseY - 18, 12, 2);
      ctx.fillStyle = "#0f3d2a"; ctx.fillRect(cx - 3, baseY - 14, 6, 1.5);
      ctx.fillStyle = "#e53170"; ctx.fillRect(cx + 5, baseY - 17, 2, 4);
    },
  },
};

const S = TILE / 32;
const PAD_X = 20, PAD_TOP = 60; // room around the base box for art that overhangs it
const sprites = new Map();

function spriteFor(type, frame, variant) {
  const id = `${type}|${frame}|${variant}`;
  if (!sprites.has(id)) {
    const def = DEFS[type];
    sprites.set(id, bake(def.w + PAD_X * 2, def.h + PAD_TOP + 2, (g) => def.render(g, PAD_X, PAD_TOP, frame, variant)));
  }
  return sprites.get(id);
}

export function createObject({ type, tx, ty, name, content, solid = true }) {
  const def = DEFS[type];
  if (!def) throw new Error(`Unknown object type: ${type}`);
  const w = def.w * S;
  const h = def.h * S;
  const x = tx * TILE + Math.round((TILE - w) / 2);
  const y = (ty + 1) * TILE - h;
  const variant = def.variants ? Math.floor(hash(tx, ty, 9) * def.variants) : 0;

  const obj = {
    type, tx, ty, x, y, w, h,
    solid,
    content: content || null,
    label: content ? `Examine ${name || type}` : null,
    render(ctx, camera) {
      const sx = Math.round(this.x - camera.x);
      const sy = Math.round(this.y - camera.y);
      shadow(ctx, sx + this.w / 2, sy + this.h - 2, this.w / 2 + 2, 3 * S, 0.22);
      const frame = def.frames ? Math.floor(performance.now() / 220) % def.frames : 0;
      blit(ctx, spriteFor(type, frame, variant), sx, sy, PAD_X + 1, PAD_TOP + 1);
      if (def.light) {
        const [lx, ly, r] = def.light, gx = sx + lx * PX, gy = sy + ly * PX;
        const glow = ctx.createRadialGradient(gx, gy, 2, gx, gy, r);
        glow.addColorStop(0, "rgba(255,236,150,0.45)");
        glow.addColorStop(1, "rgba(255,236,150,0)");
        ctx.fillStyle = glow;
        ctx.fillRect(gx - r, gy - r, r * 2, r * 2);
      }
    },
  };

  if (content) {
    obj.isPlayerInZone = (player) => facingTile(player, tx, ty);
    obj.activate = ({ dialogue }) => dialogue.open(content);
  }
  return obj;
}
