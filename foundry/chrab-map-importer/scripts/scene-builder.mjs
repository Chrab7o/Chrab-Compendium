/**
 * Turns a parsed .chrabmap file into Foundry scene data.
 *
 * This file has no dependency on Foundry's runtime (no globals), so it can be tested on its own.
 * The Foundry-facing code (dialog, upload, Scene.create) lives in importer.mjs.
 */

export const FORMAT = "chrab-map";
export const MAX_VERSION = 1;

/** A fixed id for the scene's single level: Foundry v14 keeps the background image on a level. */
export const LEVEL_ID = "chrabLevel000000";

const GRID_MIN_SIZE = 20; // CONST.GRID_MIN_SIZE
const GRID_SQUARE = 1; // CONST.GRID_TYPES.SQUARE

/**
 * Checks that `map` looks like a .chrabmap file. Throws an Error with a readable message if not.
 * @param {object} map  The parsed JSON.
 */
export function validateMap(map) {
  if (!map || typeof map !== "object") throw new Error("Not a Chrab map file.");
  if (map.format !== FORMAT) throw new Error(`Not a Chrab map file (format is "${map.format}").`);
  if (!(map.version <= MAX_VERSION)) {
    throw new Error(`This map file is version ${map.version}; this module only understands up to ${MAX_VERSION}. Update the module.`);
  }
  const ppg = map.grid?.pixels_per_grid;
  if (!Number.isInteger(ppg) || ppg < GRID_MIN_SIZE) {
    throw new Error(`Pixels per grid must be a whole number of at least ${GRID_MIN_SIZE} (got ${ppg}).`);
  }
  if (!Number.isInteger(map.grid?.cells?.x) || !Number.isInteger(map.grid?.cells?.y)) {
    throw new Error("The map's size in cells is missing.");
  }
  if (!Array.isArray(map.walls)) throw new Error("The map has no wall list.");
  if (!Array.isArray(map.lights)) throw new Error("The map has no light list.");
  if (typeof map.image !== "string" || !map.image.length) throw new Error("The map has no image.");
}

/**
 * One-line description of a map, for the dialog.
 * @param {object} map
 * @returns {string}
 */
export function describeMap(map) {
  const { x, y } = map.grid.cells;
  const terrain = map.walls.filter(w => w.sight === 10).length;
  const doors = map.walls.filter(w => w.door).length;
  return `${x} x ${y} squares, ${map.walls.length} walls (${terrain} terrain, ${doors} doors), ${map.lights.length} lights`;
}

/**
 * Builds the data for Scene.create().
 *
 * Walls and lights in the file are image pixels relative to the map's corner. Foundry draws the map
 * inside a margin of "padding", so everything is shifted by `offset` (the scene's sceneX/sceneY).
 * Foundry requires integer coordinates, so positions are rounded.
 *
 * @param {object} map                  A validated .chrabmap document.
 * @param {object} options
 * @param {string} options.name         Scene name.
 * @param {string} options.imageSrc     Path of the uploaded map image in Foundry's data.
 * @param {number} [options.padding]    Scene padding, 0 to 0.5 (default 0.25, Foundry's default).
 * @param {{x: number, y: number}} [options.offset]  Scene offset from padding (default 0).
 * @returns {object}
 */
export function buildSceneData(map, { name, imageSrc, padding = 0.25, offset = { x: 0, y: 0 } }) {
  const ppg = map.grid.pixels_per_grid;
  const ox = offset.x;
  const oy = offset.y;

  const walls = map.walls.map(w => ({
    ...w,
    c: [
      Math.round(w.c[0] + ox), Math.round(w.c[1] + oy),
      Math.round(w.c[2] + ox), Math.round(w.c[3] + oy)
    ],
    levels: [LEVEL_ID]
  }));

  const lights = map.lights.map(l => ({
    ...l,
    x: Math.round(l.x + ox),
    y: Math.round(l.y + oy),
    levels: [LEVEL_ID]
  }));

  return {
    name,
    padding,
    width: map.grid.cells.x * ppg,
    height: map.grid.cells.y * ppg,
    grid: {
      type: GRID_SQUARE,
      size: ppg,
      distance: map.grid.distance ?? 5,
      units: map.grid.units ?? "ft"
    },
    tokenVision: true,
    environment: { darknessLevel: map.darkness ?? 0 },
    levels: [{ _id: LEVEL_ID, name: "Map", background: { src: imageSrc } }],
    walls,
    lights
  };
}

/**
 * A safe file name stem for the uploaded image.
 * @param {string} name
 * @returns {string}
 */
export function imageStem(name) {
  const stem = String(name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return stem || "chrab-map";
}
