import { TILE } from "../world/tiles.js";
import { facingTile, OPPOSITE } from "./interact.js";
import { blit, shadow, PX } from "../engine/pixel.js";
import { personSprite, ART_W, ART_H } from "./people.js";

// A villager: a pixel-art character (entities/people.js) with a gentle idle bob. Solid (blocks
// movement) and interactable from any adjacent side. On interaction it turns to
// face the player and opens its dialogue. NPCs are King's real-life easter eggs;
// content is filled in later (see content/scenes.js).

const DEFAULT_PALETTE = { skin: "#f0c49a", hair: "#2c2018", shirt: "#3a86ff", pants: "#3a4766", shoes: "#3b2a22" };

export function createNpc({ tx, ty, name = "???", facing = "down", palette, content }) {
  const pal = { ...DEFAULT_PALETTE, ...(palette || {}) };
  const phase = (tx * 7 + ty * 13) % 628 / 100; // desync the bob per NPC

  const npc = {
    type: "npc",
    tx, ty,
    x: tx * TILE, y: ty * TILE,
    w: TILE, h: TILE,
    facing,
    name,
    content: content || null,
    label: `Talk to ${name}`,
    isPlayerInZone: (player) => facingTile(player, tx, ty),
    activate({ dialogue, player }) {
      this.facing = OPPOSITE[player.facing] || this.facing; // turn toward the player
      if (this.content) dialogue.open(this.content);
    },
    render(ctx, camera) {
      const sx = Math.round(this.x - camera.x);
      const sy = Math.round(this.y - camera.y);
      const bob = Math.sin(performance.now() / 420 + phase) > 0.6 ? PX : 0; // a one-pixel breath

      shadow(ctx, sx + TILE / 2, sy + TILE - 7, 15, 6, 0.25);
      const sprite = personSprite(pal, this.facing);
      blit(ctx, sprite, sx + TILE / 2, sy + TILE - 4 + bob, (ART_W + 2) / 2, ART_H + 2);
    },
  };
  return npc;
}
