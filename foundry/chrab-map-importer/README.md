# Chrab Map Importer

A Foundry VTT (v14) module that imports maps made with Chrab Map Maker.

Press `X` in the map editor to export a `.chrabmap` file. In Foundry, open the Scenes tab, press
**Import Chrab Map**, choose the file, and import. The module uploads the map image and creates a
scene with the exact walls and lights from the file. Nothing is converted on the way, so every wall
type survives: solid, terrain, invisible, ethereal, doors and secret doors.

It stands alone: it does not use or depend on the Universal Battlemap Importer.

## Install

Copy this folder to `<User Data>/Data/modules/chrab-map-importer` (for the default Windows install:
`C:\Users\<you>\AppData\Local\FoundryVTT\Data\modules\chrab-map-importer`), then enable it in your world.
A folder junction works too, so edits here show up in Foundry after a reload.

## The file format

`.chrabmap` is JSON. Positions are image pixels relative to the map's top-left corner.

```
format "chrab-map", version 1, name
grid    { cells: {x, y}, pixels_per_grid, distance, units }
darkness  0 to 1
walls   [ Foundry wall data: c, move, sight, light, sound, dir, door, ds ]
lights  [ Foundry light data: x, y, rotation, walls, vision, hidden, config ]
image   base64 PNG
```

## Files

- `scripts/scene-builder.mjs`: file validation and scene data, with no dependency on Foundry's runtime.
- `scripts/importer.mjs`: the Scenes tab button, the dialog, the image upload and `Scene.create`.
