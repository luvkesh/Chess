# Finished sets and boards

A finished set or board is made ahead of time and only shown by the game. Every piece, board, tray and
clock is modelled once in the finest detail; what that detail does to light is then drawn into pictures
that lie on a much simpler shape. A set travels in `meshes/set-<id>.bin`; a board, with the trays and the
clock that belong to it, in `meshes/board-<id>.bin`. `src/table3d.js` unpacks both. Until a pack arrives,
or if it cannot, the pieces of `src/pieces3d.js` and the board of `src/world3d.js` with the same id stand
in, so every finished one needs its entry there too.

Finished so far: the sets `regency` (Regency Gilt) and `staunton` (Classic Staunton), the boards `walnut`
(Walnut & Maple) and `tournament` (Tournament Green).

## What they must reach

- **The design.** Every ornament is traced from the owner's picture. Lay the game's picture exactly over
  the design and correct difference by difference: outlines within 2 to 5 %. Then look from every side and
  from above, because the player looks down. No balloon pieces: a true shape all round.
- **From the seat.** Light squares at least 3 times as bright as dark ones; white and black pieces told
  apart at a glance on both kinds of square; gold still reads as gold.
- **Cost.** Pieces, board, trays and clock together: 180,000 triangles in view, 40 meshes, 60 MB on the
  graphics card. A set is at most 5 MB to fetch, a board 1 MB. `test/looks.test.js` keeps every pack within
  its share, `tools/room/check.js` counts the whole table in the real game.

## Making the packs

    cd apps/web-prototype/tools/table
    python3 pack.py set regency ../../meshes/set-regency.bin WHITE BLACK     # looks: sets/regency.json
    python3 pack.py board walnut ../../meshes/board-walnut.bin PAGE

`WHITE`, `BLACK` and `PAGE` name what modelling leaves behind: `NAME.gz` (shapes), `NAME-1.png` and
`NAME-2.png` (pictures). `pack.py` says at its top what they hold. Then build the game and the website
(both read which packs there are), and take again what shows the set: the card of its room
(`tools/room/card.js`), and on the website the pictures of the set and the effect clips.

`pack.py` needs numpy and Pillow, and shares its picture and stream formats with `tools/room/write.py`.
The programs that model the pieces and boards stay with the owner's design pictures outside this public
repository, in the project's shared folder (`planning/pieces-upscale/sample-code/wave1`, README there).

## How they are drawn

- **An army is one shape a piece, two pictures, one material.** The first picture holds the colour, against
  the material's own colour, and the gilding (as a distance, so that its edge stays sharp close up); the
  second the way the surface faces inside its patch. Every corner knows how its patch is turned.
- **Two levels in one shape.** A piece has two lists of triangles over the same corners: `play` for the table
  (116,800 triangles for 32 pieces) and `near`. `levels()` gives the near one to pieces taller than 300
  pixels, the closest first, while the whole army stays under 165,000.
- **`sets/<id>.json`** says how each army takes light: `made` (ivory, lacquer, wood), roughness, the polish
  over it (`coat`), `light` (how much of the room's light, by colour), the same for its `gold`, and `own`:
  the share of its reflections that comes from surroundings of its own. Gold and lacquer need those; the
  light of a room alone leaves them dull.
- **Board, trays and clock share one page** of pictures and one material. The polish picture also says what a
  thing is made of (cloth, bare, gilt), ordered so that blends seen from afar never look like a third thing.
- **The clock's skins** (`body` and `metal` in the catalog) stain its wood and plate its metal. Its
  buttons, hands and flags are parts of their own in the pack; `clockOf` moves them with the time.
- **Contact shadows** of all pieces are one mesh (`contacts` in `scene.js`).

## Learned the hard way

- Never compress directions the way colours are (ETC1S): gold looks hammered. They travel as two grey pictures.
- Judge ivory, gold and lacquer from the seat and in the room's own light. Warm rooms turn ivory brown, and
  black lacquer in the designs is charcoal, not black. Compare middle tones; highlights mislead.
- Nothing on the squares may rise above y = 0: the mirror and the highlights lie there.
- What repeats on the page (mouldings, cloth) needs 40 pixels of itself around it, or its neighbours show
  as dark dashes when seen at a slant.
- Values that swing far from corner to corner must be `centroid` varyings, or one pixel at a rim goes wild
  and the glow turns it into a coloured block.
- A room, board or set changes on the table only when its pack is in; the old one stays until then.
- Without a graphics card a picture takes seconds. Compare times only against each other.
