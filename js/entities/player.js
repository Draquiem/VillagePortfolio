import { loadImage } from "../engine/assets.js";
import { TILE } from "../world/tiles.js";
import { blit, shadow } from "../engine/pixel.js";
import { personSprite, ART_W, ART_H } from "./people.js";

// Two movement styles (pick with MOVEMENT):
//   "free" — smooth 8-direction movement with instant turning. A small hitbox at
//            the feet collides with solid tiles, slides along walls, and nudges
//            the player around corners when they're slightly misaligned with a gap.
//   "grid" — Gen-IV-Pokémon style: snap to the grid and glide one tile per step;
//            tap a direction to turn in place, hold to walk. No diagonals.
// Either way the player exposes tileX/tileY (the tile under its feet) and facing,
// which is all doors, objects and NPCs need. Walkability comes from the scene.
export const MOVEMENT = "free";

const SPEED = 330;          // free: pixels per second
// free: feet hitbox inside the TILE×TILE cell whose top-left is (x, y)
const HIT = { x0: 15, x1: 49, y0: 42, y1: 62 };
const HIT_CX = (HIT.x0 + HIT.x1) / 2, HIT_CY = (HIT.y0 + HIT.y1) / 2;
const STRIDE = 22;          // free: pixels walked per animation frame

const STEP_DURATION = 0.18; // grid: seconds to glide across one tile
const TURN_DELAY = 0.06;    // grid: tap-to-turn window before a step commits

// Drawn sprite size (feet-anchored inside the TILE-wide cell). Can grow taller
// than TILE for a head that overhangs the tile above — the renderer anchors feet.
const DRAW_W = 48;
const DRAW_H = 64;

const DIRS = {
  up:    { dx: 0,  dy: -1 },
  down:  { dx: 0,  dy: 1 },
  left:  { dx: -1, dy: 0 },
  right: { dx: 1,  dy: 0 },
};
const ROW = { down: 0, left: 1, right: 2, up: 3 };

// Optional walk-cycle sheet: rows [down, left, right, up] × cols [stand, stepA,
// stepB]. If absent we fall back to the four static per-direction PNGs, and if
// those are missing too, to a procedural pixel-art player — the game always runs.
const SHEET_COLS = 3;
const SHEET_ROWS = 4;
const LOOK = { skin: "#e9b98a", hair: "#1e1a1c", shirt: "#ff8906", pants: "#2f3a56", shoes: "#26202a" };

let sheet = null;
const statics = { down: null, up: null, left: null, right: null };
(async () => { sheet = await loadImage("assets/sprites/player.png"); })();
(async () => {
  statics.down  = await loadImage("assets/sprites/player_down.png");
  statics.up    = await loadImage("assets/sprites/player_up.png");
  statics.left  = await loadImage("assets/sprites/player_left.png");
  statics.right = await loadImage("assets/sprites/player_right.png");
})();

export function createPlayer(tileX, tileY) {
  return {
    tileX, tileY,
    x: tileX * TILE, y: tileY * TILE, // interpolated top-left of the cell (px)
    w: TILE, h: TILE,                 // footprint = one tile (for camera + depth sort)
    facing: "down",
    moving: false,
    progress: 0,
    fromX: tileX, fromY: tileY,
    toX: tileX, toY: tileY,
    turnTimer: 0,
    stepParity: 0,
    midStep: false,  // grid only: between tiles (interaction waits for the step to finish)
    walkDist: 0,     // free only: distance walked, drives the walk animation

    // Teleport onto a tile (used by the scene manager on every scene load).
    placeAt(tx, ty, facing = "down") {
      this.tileX = tx; this.tileY = ty;
      this.x = tx * TILE; this.y = ty * TILE;
      this.fromX = tx; this.fromY = ty;
      this.toX = tx; this.toY = ty;
      this.facing = facing;
      this.moving = false;
      this.midStep = false;
      this.progress = 0;
      this.turnTimer = 0;
      this.walkDist = 0;
    },

    update(dt, input, scene) {
      if (MOVEMENT === "free") this.updateFree(dt, input, scene);
      else { this.updateGrid(dt, input, scene); this.midStep = this.moving; }
    },

    // ---- free movement ----
    updateFree(dt, input, scene) {
      let vx = (input.isDown("right") ? 1 : 0) - (input.isDown("left") ? 1 : 0);
      let vy = (input.isDown("down") ? 1 : 0) - (input.isDown("up") ? 1 : 0);
      const dir = input.dir();
      if (dir) this.facing = dir;  // turning is instant
      if (!vx && !vy) { this.moving = false; this.walkDist = 0; return; }
      if (vx && vy) { vx *= Math.SQRT1_2; vy *= Math.SQRT1_2; }

      const step = SPEED * dt;
      const x0 = this.x, y0 = this.y;
      this._slide(vx * step, 0, scene);
      this._slide(0, vy * step, scene);
      const moved = Math.hypot(this.x - x0, this.y - y0);
      this.moving = moved > 0.01;
      this.walkDist += moved;
      this.tileX = Math.floor((this.x + HIT_CX) / TILE);
      this.tileY = Math.floor((this.y + HIT_CY) / TILE);
    },

    // does the feet hitbox, with the cell at (x, y), overlap anything solid?
    _blocked(x, y, scene) {
      const c0 = Math.floor((x + HIT.x0) / TILE), c1 = Math.floor((x + HIT.x1 - 0.01) / TILE);
      const r0 = Math.floor((y + HIT.y0) / TILE), r1 = Math.floor((y + HIT.y1 - 0.01) / TILE);
      for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (!scene.isWalkable(c, r)) return true;
      return false;
    },

    // move along one axis; stop flush against walls, and nudge around corners
    _slide(dx, dy, scene) {
      if (!dx && !dy) return;
      if (!this._blocked(this.x + dx, this.y + dy, scene)) { this.x += dx; this.y += dy; return; }
      // close the gap to the wall in small steps
      const n = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)));
      for (let i = 0; i < n; i++) {
        const sx = dx / n, sy = dy / n;
        if (this._blocked(this.x + sx, this.y + sy, scene)) break;
        this.x += sx; this.y += sy;
      }
      // corner assist: if a free lane is just beside us, ease toward it
      const amount = Math.abs(dx || dy), probe = 26;
      for (const side of [-1, 1]) {
        const ox = dy ? side * probe : 0, oy = dx ? side * probe : 0;
        if (!this._blocked(this.x + ox + dx, this.y + oy + dy, scene) && !this._blocked(this.x + ox, this.y + oy, scene)) {
          const nx = dy ? side * amount : 0, ny = dx ? side * amount : 0;
          if (!this._blocked(this.x + nx, this.y + ny, scene)) { this.x += nx; this.y += ny; }
          return;
        }
      }
    },

    // ---- grid movement ----
    updateGrid(dt, input, scene) {
      let spare = 0;        // time left over after reaching a tile, spent on the next step
      let walking = false;  // true if we were mid-walk this frame (no turn pause at corners)
      if (this.moving) {
        this.progress += dt / STEP_DURATION;
        if (this.progress < 1) {
          this._lerp();
          return;
        }
        // arrived — snap, then maybe chain straight into the next step
        spare = (this.progress - 1) * STEP_DURATION;
        walking = true;
        this.tileX = this.toX;
        this.tileY = this.toY;
        this.x = this.tileX * TILE;
        this.y = this.tileY * TILE;
        this.moving = false;
        this.progress = 0;
      }

      const dir = input.dir();
      if (!dir) { this.turnTimer = 0; return; }

      if (dir !== this.facing) {
        this.facing = dir;
        // from standing, a tap turns in place; while walking, round the corner without stopping
        if (!walking) { this.turnTimer = TURN_DELAY; return; }
      }
      if (this.turnTimer > 0) { this.turnTimer -= dt; return; }

      // try to step forward; if blocked, bump (stay put, keep facing)
      const d = DIRS[this.facing];
      const nx = this.tileX + d.dx;
      const ny = this.tileY + d.dy;
      if (scene.isWalkable(nx, ny)) {
        this.moving = true;
        this.fromX = this.tileX; this.fromY = this.tileY;
        this.toX = nx; this.toY = ny;
        this.progress = Math.min(spare / STEP_DURATION, 0.99);
        this.stepParity ^= 1;
        this._lerp();
      }
    },

    _lerp() {
      const t = this.progress;
      this.x = (this.fromX + (this.toX - this.fromX) * t) * TILE;
      this.y = (this.fromY + (this.toY - this.fromY) * t) * TILE;
    },

    render(ctx, camera) {
      const cellX = Math.round(this.x - camera.x);
      const cellY = Math.round(this.y - camera.y);
      const dx = cellX + (TILE - DRAW_W) / 2;
      const dy = cellY + TILE - DRAW_H;

      // soft shadow at the feet
      shadow(ctx, cellX + TILE / 2, cellY + TILE - 7, 15, 6, 0.25);

      // walk cycle: grid = step frame for the first half of each tile; free = by distance
      const col = !this.moving ? 0
        : MOVEMENT === "free" ? [1, 0, 2, 0][Math.floor(this.walkDist / STRIDE) % 4]
        : (this.progress < 0.5 ? 1 + this.stepParity : 0);
      if (sheet) {
        const fw = sheet.width / SHEET_COLS;
        const fh = sheet.height / SHEET_ROWS;
        ctx.drawImage(sheet, col * fw, ROW[this.facing] * fh, fw, fh, dx, dy, DRAW_W, DRAW_H);
        return;
      }
      if (statics[this.facing]) {
        ctx.drawImage(statics[this.facing], dx, dy, DRAW_W, DRAW_H);
        return;
      }
      blit(ctx, personSprite(LOOK, this.facing, col), cellX + TILE / 2, cellY + TILE - 4, (ART_W + 2) / 2, ART_H + 2);
    },

    // used to position the "Press E" prompt above the player's head
    centerScreen(camera) {
      return { x: this.x - camera.x + TILE / 2, y: this.y - camera.y + (TILE - DRAW_H) };
    },
  };
}
