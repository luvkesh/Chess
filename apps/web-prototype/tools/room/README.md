# Finished rooms

A finished room is made ahead of time and only shown by the game. Its shapes are modelled once, a path
tracer works out the light on every surface, and what its metal, glass and polish reflect is a picture
of the room itself. All of it travels in one pack, `meshes/room-<id>.bin`, which `src/rooms3d.js`
unpacks. Until the pack arrives, or if it cannot, the room of `src/world3d.js` with the same id stands
in, so every finished room needs one there too.

Finished so far: `salon` (Grand Cocoa Salon) and `nile` (Giza Plateau).

## What a room must reach

- The board is easy to read from the seat: light squares at least 3 times as bright as dark ones,
  and no lamp's mirror image over the pieces.
- At most 150,000 triangles and 60 meshes in view, 45 MB on the graphics card, 6 MB to fetch.
- Believable light, true materials, something alive (fire, water, leaves), all of it at rest when the
  player asks for less motion.
- Good from every side: Home turns once all round (on phones from 14 to 20 units away), the seat, black's
  seat, the free camera after a game, the card in the Collection.

`check.js` measures the first two in the real game, and that a phone shows the whole board from the seat;
`test/looks.test.js` keeps every pack within them.

## Making one

    export ROOMS=/tmp/room                    # one folder for each room, beside them the pictures and parts
    tools/room/build.sh salon quick           # layout, rough light, pack, reflections: about a minute
    tools/room/build.sh salon                 # the same with the final light (some minutes), and its card
    node tools/room/check.js salon home seat
    DSF=2 node tools/room/shots.js salon OUT home seat corner       # pictures; UI=1 home, game: with the menus

| Step | What it does | Leaves in `$ROOMS/<id>` |
|---|---|---|
| `layout.js` | runs `rooms/<id>.js`, gives every surface its place in the light picture | `tris.f32`, `verts.f32`, `mats.f32`, `lights.f32`, `cuts.txt`, `room.json`, `room.bin` |
| `bake.cpp` | follows light paths: `bake WORK SIZE PATHS CORNERPATHS` | `lm.f32`, `lmdir.f32`, `verts_out.f32` |
| `write.py` | thins the shapes out (`simplify.cpp`, `order.cpp`) and writes the pack | |
| `env.js` | takes the reflections in the game itself, so the pack must have been built once before | `env.f32`, `envtable.f32` |
| `card.js` | takes the picture of its card, `meshes/room-<id>.webp` | |

After that, build the game and the website; the website's own pictures of the room come from
`apps/website/tools/shoot.js` (README there).

Never run `layout.js` for a room between its bake and its `write.py`: the light belongs to that layout.

Python needs numpy and Pillow, the modelled parts Blender's Python (bpy 5), the bakers g++ with OpenMP.

## What rooms are made of

Everything lies beside the work folders, made by the programs named here (each explains itself at its top):

| Folder | Made by |
|---|---|
| `trim/` | `trims.py trim`: running ornament for every moulding of a classical room, one sheet for gilt, plaster, marble and wood |
| `orn/` | `ornaments.py` (Blender's Python): single carved ornaments, one sheet |
| `tex/` | `surfaces.py`: wood, parquet, silk, marble, carpet, inlay; `rooms/salon/pictures.js`: portraits, book titles |
| `parts/` | `rooms/salon/{chair,chair_low,knight,sweets,garden}.py`: modelled things |
| `art/`, `gs/` | `rooms/nile/pictures.js` (hieroglyphs, reliefs, table, floor, plants), then `rooms/nile/surfaces.py` (the same worked in stone, gold, bark) |
| `gfar/`, `gtex/` | `rooms/nile/{sphinx,far}.py` (the far bank, rendered once), then `sky.py` and `view.py` (the layers the game hangs up) |
| `gparts/` | `rooms/nile/statues.py`: the cat and the king |

A modelled part is made twice (`parts.py`): a dense model with every fold, and a light one that wears the
dense one's detail as pictures (`detail.cpp` works them out).

## The room file

`rooms/<id>.js` builds the room with `shapes.js` and exports `{ lights, pivots, split, apart, whole, pack }`.

- **Units.** One unit is about 18 cm; the table stands at the origin, white sits at +z. The board is 11.3
  wide, its underside at y = −0.46, which is the table's top; a floor lies near −4.6.
- **Materials.** `mat(name, albedo, { clear, ghost, cut, sheet })`: `albedo` is what the baker sees (linear).
  `clear` casts nothing, `ghost` is there for the light only, `cut` names a cut-out picture, `sheet` is a
  single skin seen from both sides. How the game draws it stands in `pack.mats`: `c`, `n`, `r` pictures
  (colour; the way it faces, green up; roughness in red, and in green metal, or shade with `rk: 'shade'`,
  or a cut-out with `rk: 'cut'`), `rough metal bump gloss coat sheen glow tint thin sway`, `most` (the brightest its
  light may get), `kind: 'crystal' | 'pane' | 'view'`, and `top: 1` for the table's top, which shades itself
  round the trays and the clock wherever they stand.
- **Shapes.** `sheet plane flat box cbox block lathe turn sweep geo use`: see their comments. A big quiet
  surface gets a chart in the light picture; small or busy things keep their light at the corners. `k` makes
  a chart coarser or finer. A chart must not be sheared: give `at(s, t)` when a sheet's own grid is.
- **Parts with a meaning.** `part('chand')`, `table`, `ontable`, `hour`, `minute`, and anything in `pack.moves`
  (boats). Everything else is split by `sides(fn)`, so that what is behind the eye is not drawn; `apart` names sides that
  step aside when the eye is behind them, `whole` materials not worth splitting.
- **Lights** for the baker, 14 or 15 numbers each: a glowing ball, a glowing rectangle, the sun; the last
  says whether it is a fire (it flickers). An open place also has `sky.f32`.
- **`pack.simplify`.** How far a surface may drift when triangles nobody would miss are taken away: 0.008
  units unless said, `{ drift, mats: { name }, parts: { ontable: 0.003 } }` for less where the eye comes close.
- **`pack.look`.** The box and point its reflections were taken from; heights of floor and table; `bounds`
  of the free camera (`tableS`: half a square table; `solid`: boxes it must not stand in); fog; the lights
  that fall on the board and the pieces (`hemi`, `lights`, `key`, `glow`: the room itself is not touched by
  them); `outdoor`, `vista`; and `card: { eye, at, fov }` if the usual view of the card does not suit.
- **`pack.far`** (open air): what hangs behind the room, the river that mirrors it, birds.

## Learned the hard way

- Play a game in the room on a phone's size as well (`UI=1 SIZE=390x844 shots.js ID OUT home game`): with a
  message open the seat backs far off, and a room that holds it lower than `SEAT_TOP` in `scene.js` cuts off
  the board's outer files.
- Look at pictures after every change, from every pose, at the size a player sees. A light that is right on
  a ball in a test is often wrong in a room.
- Long streaks in stone read as wood. Ripples, grain and cracks need three sizes at once, and none may repeat
  in sight.
- Nothing whose place depends on the game (trays, clock, board side) may be in the baked light.
- Normal pictures have green up. `sheet`'s front is on the side of ds × dt; `flip` turns it.
- Light spots inside things are ignored by the baker; what still leaks is two surfaces that do not meet.
- A lamp near a surface gives a hot spot in the light picture: `most` caps it, a bigger, dimmer lamp cures it.
- The far view shows light / π: judge skies with the game's tone curve, not by their numbers.
- Reflections are taken in the game: after any change to the light, colours or `far`, take them again.
- Without a graphics card a picture takes seconds and a room half a minute to appear. Compare times only
  against each other (`OLD=1` shows the stand-in).
