# Finished rooms

A finished room is made ahead of time and only shown by the game. Its shapes are modelled once, a path
tracer works out the light on every surface, and what its metal, glass and polish reflect is a picture
of the room itself. All of it travels in one pack, `meshes/room-<id>.bin`, which `src/rooms3d.js`
unpacks. Until the pack arrives, or if it cannot, the room of `src/world3d.js` with the same id stands
in, so every finished room needs one there too.

Finished so far:

| Room | Place | Good to copy from it |
|---|---|---|
| `salon` | Grand Cocoa Salon | walls with panels, parquet, chandelier, clock |
| `nile` | Giza Plateau | open air, a river that mirrors the far bank, boats, birds, fires |
| `athens` | the Stoa of Athens below the Acropolis | fluted columns, vases with figures, olive trees |
| `roma` | an emperor's box over the Colosseum | a crowd, an oval far view, awnings, a moon |
| `mughal` | a garden pavilion facing the Taj Mahal | inlaid marble, pierced screens, a long pool |
| `ming` | a study in the Forbidden City | silk, porcelain, lacquer, lattice, dragons, a moon gate |
| `venice` | a hall over the Grand Canal | cut glass, painted ceiling, water in the game, gondolas |
| `paris` | a café terrace below the Eiffel Tower | a painted hall behind doors, fountains and searchlights that move |
| `winter` | the Winter Palace on a snowy night | malachite, frost, falling snow, waltzing couples, skaters |
| `deco` | a rooftop above Times Square | neon that chases, airships, traffic, enamel and chrome |
| `library` | the Midnight Library, a tower of books | coloured glass that dyes the light, books by the hundred, an orrery that turns, a cat that breathes |
| `stonehenge` | the ring of stones at midsummer's sunrise | rough stone in few triangles, veils of mist, coloured smoke, a carved table |
| `marble` | a hall of sculpture under a glass vault | sculptures, a crystal chandelier, inlaid flowers, falling water, orange trees |
| `norse` | a great hall on a fjord under northern lights | carved wood, furs, a tapestry, a longship seen in the water, an aurora of its own (`norse/sky.py`) |
| `tokyo` | a garden on a tower's roof at the blue hour | a pond that mirrors the room, falling petals, paper doors, a lit city |
| `indus` | Mohenjo-daro's Great Bath in the morning | clear water that plays with the light, brick by the thousand, cloth that hangs to dry, beasts |
| `inca` | Machu Picchu soon after sunrise | clouds poured into the far view, maize and quinoa, weaving, fitted stone, llamas |

## What a room must reach

- The board is easy to read from the seat: light squares at least 3 times as bright as dark ones,
  and no lamp's mirror image over the pieces.
- At most 150,000 triangles and 60 meshes in view, 45 MB on the graphics card, 6 MB to fetch.
- Believable light, true materials, something alive (fire, water, leaves), all of it at rest when the
  player asks for less motion.
- Good from every side: Home turns once all round (on phones 21 units from the table), the seat, black's
  seat, the free camera after a game, the card in the Collection.

`check.js` measures the first two in the real game, and that a phone shows the whole board from the seat;
`flash.js` turns Home all round and finds flashes of light; `test/looks.test.js` keeps every pack within the limits.

## Making one

    export ROOMS=/tmp/room                    # one folder for each room, beside them the pictures and parts
    tools/room/build.sh salon quick           # layout, rough light, pack, reflections: about a minute
    tools/room/build.sh salon                 # the same with the final light (some minutes), and its card
    node tools/room/check.js salon home seat
    node tools/room/flash.js salon            # no flash of light while the view turns: about a minute
    DSF=2 node tools/room/shots.js salon OUT home seat corner       # pictures; UI=1 home, game: with the menus

| Step | What it does | Leaves in `$ROOMS/<id>` |
|---|---|---|
| `layout.js` | runs `rooms/<id>.js`, gives every surface its place in the light picture | `tris.f32`, `verts.f32`, `mats.f32`, `lights.f32`, `cuts.txt`, `moving.txt`, `room.json`, `room.bin` |
| `bake.cpp` | follows light paths: `bake WORK SIZE PATHS CORNERPATHS` | `lm.f32`, `lmdir.f32`, `verts_out.f32` |
| `write.py` | thins the shapes out (`simplify.cpp`, `order.cpp`) and writes the pack | |
| `env.js` | takes the reflections in the game itself, so the pack must have been built once before | `env.f32`, `envtable.f32` |
| `card.js` | takes the picture of its card, `meshes/room-<id>.webp` | |

After that, build the game and the website; the website's own pictures of the room come from
`apps/website/tools/shoot.js` (README there).

Never run `layout.js` for a room between its bake and its `write.py`: the light belongs to that layout.
Colours, how a stuff shines, the size of pictures, `far`, `moves` and `look` can change without new light:
`layout.js`, `write.py`, `build.py`. A new corner, a changed chart or a moved lamp needs the bake again. Dividing
a room into other parts or sides only puts its corners in another order: lay it out into a new folder beside the
old one, and `regroup.py OLD NEW` hands the light on.

`WHERE=60 node tools/room/layout.js ID OUT 1536` lists the sixty lines of a room's file that make the most
triangles.

Python needs numpy and Pillow, the modelled parts and far views Blender's Python (bpy 5), the bakers g++
with OpenMP.

## In which order

1. **Read what the game says of the place** (`suites3d.js`, `world3d.js`, the era's text, Rooky's lines) and
   build that, at that hour and in that year.
2. **Drawings** (`rooms/<id>/pictures.js`): running borders, panels, the table, the floor.
3. **Surfaces** (`rooms/<id>/surfaces.py`): the drawings worked in stone, wood, enamel; stones; the sheet of
   small stuffs. It prints how much light each gives back: those numbers go into the room file.
4. **Sky** (`rooms/<id>/sky.txt`, `skies.py`), then the **far view** (`rooms/<id>/far.py`, `view.py`).
5. **The room file**, quick light, pictures from every pose, corrections; then `check.js`, the final light,
   and the same again on a phone's size.

## What rooms are made of

Shared tools, each explained at its top:

| Tool | What for |
|---|---|
| `shapes.js`, `stuff.js` | building the room's shapes; small things made of a sheet of stuffs |
| `pen.js`, `ornaments.js`, `figures.js`, `dragon.js` | drawing in a browser's canvas: borders, acanthus, people from the side, dragons. `pen.run(out, draw, names, args, ['700 40px Cinzel'])` lets it write in the game's own typefaces |
| `surfaces.py`, `stones.py`, `stuffs.py` | what paint, marble, wood, silk are like close by; drawings laid out in stones; the sheet of sixteen stuffs |
| `sdf.py`, `carve.py`, `parts.py`, `detail.cpp` | solid shapes as functions, and carved pieces in few triangles that wear the fine one's detail |
| `folk.py` | people, statues, soldiers, horses for far views and gables |
| `skies.py`, `sky.cpp` | a sky from a page of settings, for the game, for Blender and for the room's light |
| `vista.py`, `fronts.py`, `view.py` | the far view: modelled here, rendered once in Blender in layers, written as pictures |
| `mist.py`, `mist.cpp` | clouds and haze poured into the finished layers (`rooms/<id>/mist.txt`); the far view also has to be rendered as distances once, `render(..., far=True)` |
| `relief.py`, `trims.py`, `ornaments.py` | the Salon's mouldings and carved ornaments |

Everything a room is made from lies beside the work folders, not in the repository (its size), and can be made
again by the programs in `rooms/<id>/`; the top of each room's file names the folders it reads. Some carvings
serve several rooms: Rome's eagle, griffin and lion (`rooms/roma/statue.py`), Venice's shells, masks and
gondola (`rooms/venice/carvings.py`).

## The room file

`rooms/<id>.js` builds the room with `shapes.js` and exports `{ lights, pivots, split, apart, whole, gel, pack }`.

- **Units.** One unit is about 18 cm; the table stands at the origin, white sits at +z. The board is 11.3
  wide, its underside at y = −0.46, which is the table's top; a floor lies near −4.6. The trays for taken
  pieces lie at x ±5.3 to ±6.9 (z ±2.8), on upright phones at z ±6.3 (x ±2.8): nothing may stand there.
- **Materials.** `mat(name, albedo, { clear, ghost, cut, sheet })`: `albedo` is what the baker sees (linear).
  `clear` casts nothing, `ghost` is there for the light only, `cut` names a cut-out picture, `sheet` is a
  single skin seen from both sides. How the game draws it stands in `pack.mats`: `c`, `n`, `r` pictures
  (colour; the way it faces, green up; roughness in red, and in green metal, or shade with `rk: 'shade'`,
  or a cut-out with `rk: 'cut'`), `rough metal bump gloss coat sheen glow tint thin sway`, `most` (the brightest its
  light may get), and `top: 1` for the table's top, which shades itself round the trays and the clock wherever
  they stand. `kind: 'crystal'` is clear glass (`stain: 1`: coloured by its tint; `split`: how far it splits the
  light, 0.04 for cut crystal, 0.007 for a drinking glass), `kind: 'pane'` a window's shine (`frost`: ice
  flowers from picture `c`; `stained`: coloured glass, `c` its colours, `r` its leads), `kind: 'view'` a picture
  that shines by itself, times `glow`, `kind: 'veil'` mist, smoke or falling water: `r` says how dense it is (`lit: true`:
  and in green how bright), `glow` its light, `thick` how much it hides, `roll` how many times a second its picture goes by.
  `caustic`: the light that clear water throws back onto a stuff.
- **Shapes.** `sheet plane flat box cbox block lathe turn sweep geo use`: see their comments. A big quiet
  surface gets a chart in the light picture; small or busy things keep their light at the corners
  (`vert: true`). `k` makes a chart coarser or finer. A chart must not be sheared: give `at(s, t)` when a
  sheet's own grid is. `use(part, m, { shift: [right, down] })` dresses a carved part in another stuff.
- **Mouldings.** `sweep(material, path, closed, profile, frame, opt)`: a profile's first number points to the
  left of the path's travel, and its visible side is to the right of the profile's own travel. So outer edges,
  bases and table edges are traced from the bottom up, frames of openings from the outer edge inward.
- **Parts with a meaning.** `part('chand')`, `table`, `ontable`, `hour`, `minute`, anything in `pack.moves`
  (they throw no fixed shadow), and `under`: what carries the table, drawn only when it can be seen
  (`look.under`: the radius of the table's top). Everything else is split by `sides(fn)`, so that what is behind the
  eye is not drawn; `apart` names sides that step aside when the eye is behind them, `whole` materials not
  worth splitting. `look.aside` names parts (a pillar, a corner lamp, a lattice wall) that step aside while they
  stand between Home's or the seat's camera and the table; the free camera always sees them.
- **Lights** for the baker, 14 or 15 numbers each: a glowing ball, a glowing rectangle, the sun; the last
  says whether it is a fire (it flickers). An open place also has `sky.f32`, the one its far view leaves. `gel` names
  a file of coloured windows (`bake.cpp` says how it is written): light that passes one takes its colour.
- **`pack.simplify`.** How far a surface may drift when triangles nobody would miss are taken away: 0.008
  units unless said, `{ drift, mats: { name }, parts: { ontable: 0.003 } }` for less where the eye comes close.
- **`pack.look`.** The box and point its reflections were taken from; heights of floor and table; `bounds`
  of the free camera (`tableR` or `tableS`: a round or half a square table; `solid`: boxes it must not stand in);
  fog; the lights that fall on the board and the pieces (`hemi`, `lights`, `key`, `glow`: the room itself is not
  touched by them); `outdoor` (whatever lies between a far-off eye and the table steps aside), `vista`; `unseen`:
  parts left out of the reflections; `hangsHigh`: the part `chand` is seen in the opening view and behind Home's title
  too, instead of making way for them (it always steps aside when it would hide the board: whatever hangs over the
  table must be in `chand`, or Top view cannot be played; `node tools/room/cover.js ROOM` looks for that); and
  `card: { eye, at, fov }` if the usual view of the card does not suit.

### What lives (all of it stands still when the player asks for less motion)

- **`pack.moves`**: `{ part, from, to, time, at, rock, bob, back, swell, mirror, over }`, or `ring: { at, r, lean, spin }`
  for a couple that waltzes round; `over: 1` draws it in front of the far view. `spin: { at, axis }` turns a part,
  `swing: { at, axis, by }` lets it hang to and fro, `breathe: { at, by }` lets it sleep; `in` ties it to another part.
- **`pack.flames`, `fires`, `halos`, `steam`, `snow`, `birds`.** A halo is the soft shine round a lamp:
  `[x, y, z, reach, r, g, b, part]`. Flames and halos name the part they belong to, so that they leave with it.
  Steam with an `ink` is smoke; snow with `petals` is blossom. What stands by the water and shall be seen in it is
  named in `pack.mirrored`: a part, or `part:stuff,stuff` for some of its materials only.
- **`pack.far`**: what hangs behind the room. `sheets` are the layers of the far view, farthest first; each
  hangs where its `on` rows say (distance, height, and whether that is meant beyond the walls, `walls`, `oval`
  or `canal`), so that near things slide against far ones. Further `moon`, `stars`, `beams` (searchlights),
  `jets` (fountains), `water` with `pool` and what it `mirrors`, `neon` (signs whose bulbs chase, that write
  themselves, or a strip of news), `ships`, `traffic` (cars that shrink into the distance), `clear` with `deep`
  (water one sees the ground through, and the light it throws). A sheet that begins lower than its picture goes on
  downwards with the picture's last row: a sea of clouds needs no more. The comments in `rooms3d.js` say what each number is.

## Learned the hard way

### Looking

- Play a game in the room on a phone's size as well (`UI=1 SIZE=390x844 shots.js ID OUT home game`): with a
  message open the seat backs far off, and a room that holds it lower than `SEAT_TOP` in `scene.js` cuts off
  the board's outer files.
- Look at pictures after every change, from every pose, at the size a player sees. A light that is right on
  a ball in a test is often wrong in a room.
- Home looks about 9° down with the room's far end 13° above the horizon at the top of a wide screen and 35° on
  a phone; the table's far edge hides what lies lower than 12° below.
- On a phone Home goes round the table 21 units away and 6 to 8 high, outside most rooms' walls: whatever stands
  taller than that has to step aside there (`outdoor`, `apart`, `look.aside`). Look at it from eight sides, with the
  menus' own places: `UI=bare SIZE=390x844 shots.js ID OUT home0 home45 home90 … home315`.
- Home on a computer and on a phone are two different views: measure triangles at 960 x 600 or more, and on
  more than one side.
- Without a graphics card a picture takes seconds and a room half a minute to appear. Compare times only
  against each other (`OLD=1` shows the stand-in).

### Light

- Nothing whose place depends on the game (trays, clock, board side) may be in the baked light.
- Light spots inside things are ignored by the baker; what still leaks is two surfaces that do not meet. Let
  walls end a little behind the room's inner corner.
- A lamp near a surface gives a hot spot in the light picture: `most` caps it, a bigger, dimmer lamp cures it.
- The quick light is blotchy and the final one is not: judge shapes and colours in it, not walls.
- What glows (`kind: 'view'`) turns white above about 1.7: draw the ribs and lines of a lamp darker than they
  are, and give neon strong colours at a low `glow`.
- The far view shows light / π: judge skies with the game's tone curve, not by their numbers.
- Reflections are taken in the game: after any change to the light, colours or `far`, take them again.
- One pixel a thousand times too bright is nothing by itself, but the bloom makes a flare of it for a frame. Two causes
  are dealt with in the game: light carried past the edge of a sliver (`centroid` in `rooms3d.js`) and gold that
  throws the sun back (`noFlash` in `scene.js`). A new shader that hands light or a power from its corners needs `centroid` too.
- Smoothing never crosses from one piece of the light picture to the next: a floor laid in several pieces shows a line
  wherever a steep shadow runs over a joint. Lay it as one `plane`.
- A segmentation fault of the baker means a corner that is not a number.

### Surfaces

- Long streaks in stone read as wood. Ripples, grain and cracks need three sizes at once, and none may repeat
  in sight.
- Normal pictures have green up. `sheet`'s front is on the side of ds × dt; `flip` turns it. A black thing in
  the light is usually one that faces the wrong way.
- Never round a number inside a sheet's function: it must run on without steps.
- Two level faces at one height flicker; coincident faces of neighbouring copies turn black.
- Dark silk, leather and enamel need a `tint` above 1, or they are only black shapes from the table.
- A mirror-smooth dark floor or table needs a calm normal picture; pure metal under a night sky looks black.
- Pictures that are pressed for the graphics card need sides that are multiples of 4, also at half size.
- One carved shell used 25 times costs as much as a statue. Straight rods are `sheet` prisms, not tubes.
- Round a table's edge a `sweep` runs along `rect(-X, Z, X, -Z)`: the other way round it faces inward and is black.
- A block shows its stuff folded at its middle unless its place in the sheet is given: `on('wood', size)`, or
  `stuffs(names, m, { centred: true })`. Carved boulders and blocks: `Sheet.boxed`.
- Marks pressed into a drawing and marks raised on it cancel each other where they lie on top of one another.
- Many sides cost many draws: where everything is in view anyway, one big `split` with a few sides in `apart` draws
  a material once. Pictures take most of the graphics memory: say `wide` for every one that is not looked at closely.
- What is only seen far off needs a copy of its own in a tenth of the triangles (Venice's `distant` gondola), and
  what the water mirrors is drawn twice.

### Far views

- The game's camera sees 640 units. Sheets hang at most 580 away.
- Neighbouring sheets overlap a little at the same height, or a line of sky shows between them.
- Things painted on a ground sheet lean when the eye moves; hang the sheet's end where a railing or a wall first
  shows the ground.
- What stands behind another layer needs `hidden_by` in `far.json`, or it shows as a ghost at its edges.
- Crowds, leaves and lit windows need tints of 2 to 3; painted signs must shine only for the eye, their light
  on the street comes from hidden lamps.
- Clouds: a few small ones alone in the sky look like crumbs, one big one like an explosion (`least`, `cover`, another
  `seed` in `sky.txt`). All layers of one far view get the same haze, or a line shows where two of them meet.
- Nothing painted may stand where the game's own cars, boats or skaters pass.
- Adverts name only the four brands of `src/billboards.js`.
