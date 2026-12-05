import { loadImage } from "../engine/assets.js";
import { TILE } from "../world/tiles.js";
import { blit, shadow, PX } from "../engine/pixel.js";
import { buildingArt } from "../world/buildings.js";

// Portals move the player between scenes.
//   kind "building" — overworld structure. Stand on its door tile facing it and
//                     press E to enter the linked interior scene.
//   kind "door"     — interior exit mat. Walk onto it to leave (trigger "step").
// `to` is a scene id, or "@back" to pop the return stack (used by exit doors).

const FACE_TO_INTERACT = { down: "up", up: "down", left: "right", right: "left" };

export function createPortal(def) {
  return def.kind === "door" ? createDoor(def) : createBuilding(def);
}

function createBuilding({ id, spriteKey, label, tx, ty, w = 3, h = 2, doorSide = "down", to, toSpawn = "entry", toFacing }) {
  const key = spriteKey || id;
  let sprite = null;
  (async () => { sprite = await loadImage(`assets/sprites/building_${key}.png`); })();

  const midX = tx + Math.floor(w / 2);
  const midY = ty + Math.floor(h / 2);
  const doorTile = (() => {
    switch (doorSide) {
      case "up":    return { tx: midX, ty: ty - 1 };
      case "left":  return { tx: tx - 1, ty: midY };
      case "right": return { tx: tx + w, ty: midY };
      default:      return { tx: midX, ty: ty + h }; // down
    }
  })();
  const requiredFacing = FACE_TO_INTERACT[doorSide];

  const portal = {
    id, kind: "building", trigger: "interact",
    to, toSpawn, toFacing,
    x: tx * TILE, y: ty * TILE, w: w * TILE, h: h * TILE,
    footprint: { tx, ty, w, h },
    doorTile, requiredFacing,
    label: `Enter ${label}`,
    isPlayerInZone(player) {
      return (
        !player.midStep &&
        player.tileX === doorTile.tx &&
        player.tileY === doorTile.ty &&
        player.facing === requiredFacing
      );
    },
    activate({ world }) { world.trigger(portal); },
    render(ctx, camera) {
      const sx = Math.round(this.x - camera.x);
      const sy = Math.round(this.y - camera.y);
      shadow(ctx, sx + this.w / 2 + 6, sy + this.h - 2, this.w / 2 + 6, 10, 0.18);
      if (sprite) {
        // a hand-drawn PNG always wins (see assets/sprites/README.md)
        ctx.drawImage(sprite, sx, sy, this.w, this.h);
      } else {
        const art = buildingArt(key, w, h);
        blit(ctx, art.sprite, sx, sy, art.ax, art.ay);
      }

      // wooden name plate above the door
      ctx.font = "bold 12px Courier New, monospace";
      const plateW = Math.ceil(ctx.measureText(label).width) + 14;
      const px = Math.round(sx + this.w / 2 - plateW / 2), py = sy + this.h - 30 * PX - 17;
      ctx.fillStyle = "#3b2414"; ctx.fillRect(px - 2, py - 2, plateW + 4, 20);
      ctx.fillStyle = "#b07a48"; ctx.fillRect(px, py, plateW, 16);
      ctx.fillStyle = "#c99560"; ctx.fillRect(px, py, plateW, 2);
      ctx.fillStyle = "#fff6df";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, sx + this.w / 2, py + 9);
    },
  };
  return portal;
}

function createDoor({ tx, ty, to = "@back", toSpawn, toFacing }) {
  return {
    kind: "door", trigger: "step",
    to, toSpawn, toFacing,
    tx, ty,
    x: tx * TILE, y: ty * TILE, w: TILE, h: TILE,
    footprint: null, // the doorway tile stays walkable
    render(ctx, camera) {
      const sx = Math.round(this.x - camera.x);
      const sy = Math.round(this.y - camera.y);
      // dark opening
      ctx.fillStyle = "#241a13";
      ctx.fillRect(sx + TILE * 0.18, sy + TILE * 0.04, TILE * 0.64, TILE * 0.82);
      // frame
      ctx.strokeStyle = "#6b4220";
      ctx.lineWidth = 4;
      ctx.strokeRect(sx + TILE * 0.18, sy + TILE * 0.04, TILE * 0.64, TILE * 0.82);
      // welcome mat
      ctx.fillStyle = "#b06a3a";
      ctx.fillRect(sx + TILE * 0.24, sy + TILE * 0.82, TILE * 0.52, TILE * 0.12);
      // label
      ctx.fillStyle = "#ffea80";
      ctx.font = "bold 10px Courier New, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("EXIT", sx + TILE / 2, sy + TILE * 0.42);
    },
  };
}
