export const TILE = 64;

// Tile enum. Map files (see content/scenes.js) encode one tile per character
// in base-36, so indices 0-9 use digits and 10+ use letters a, b, c, ...
// How each tile looks lives in world/terrain.js.
export const T = {
  // outdoor
  GRASS: 0,
  GRASS_DARK: 1,
  PATH: 2,
  WATER: 3,
  FLOWER: 4,
  SAND: 5,
  STONE: 6,
  BRIDGE: 7,
  // interior
  FLOOR_WOOD: 8,
  FLOOR_TILE: 9,
  RUG: 10,        // 'a' — floor decal, drawn under entities
  WALL: 11,       // 'b' — solid (wall tops / sides)
  WALL_DARK: 12,  // 'c' — solid (back wall, seen face-on)
  HEDGE: 13,      // 'd' — solid (outdoor + garden walls)
  DIRT: 14,       // 'e'
  // outdoor detail
  TALL_GRASS: 15, // 'f' — walkable, sways
  FENCE: 16,      // 'g' — solid picket fence; joins with neighboring fence tiles
  TREES: 17,      // 'h' — solid tree line (map borders, groves)
};

// Tiles that block movement. The grid (world/grid.js) seeds its solid map from
// this set; bridges stay walkable so they can cross water.
export const SOLID_TILES = new Set([T.WATER, T.WALL, T.WALL_DARK, T.HEDGE, T.FENCE, T.TREES]);
