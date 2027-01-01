# Captures, wins and trails: how they are made

Built 1 January 2027. Every capture is one continuous movement: the piece in hand comes, the taken piece takes the hit on
its own square, really breaks, burns, melts or freezes, and only then does the winner step onto the square. The trace stays
a few seconds and the taken piece stands whole again in its tray. A win is the same idea at room size.

## The files

| File | What it holds |
| --- | --- |
| `src/fx3d.js` | The kit: films of fire and smoke, sparks, lightning, chips and petals, a piece's burning or freezing skin, its parts, traces on the board, puddles, sand, ink, vines, fountains, flashes of light. Everything that moves is moved by the graphics card. |
| `src/break3d.js` | Cuts a piece into solid parts (ahead of time, in idle moments) and lets them fall. |
| `src/elements3d.js` | The director: eleven families of captures, the blow on the beaten king, `rehearse` (everything made ready ahead of time), the small cheer. |
| `src/wins3d.js` | The win of each family, and the calm win. |
| `src/trails3d.js` | The sixteen trails (`WAYS`). |
| `src/scene.js` | Who moves when (`TAKES`), the camera, the checkmate (`celebrate`), the three views. |
| `packages/content/catalog.json` | An item names its family: `strike` (capture), `storm` (win), `style` (trail); `form` picks a look of its own inside the family (sand, lotus, star, diwali, harvest, nile). |

Rules: nothing dims the screen; bright flashes come at most twice a second; each effect follows the size of the piece
taken; a player whose device asks for less motion gets one calm look for all of them (soft light, nothing flies, flashes
or shakes); with animations off pieces are simply placed. Weak devices get fewer bits and smaller films (`lvl()`, `amount()`).
Fire and lightning are the benchmark for how strong an effect has to be. Trails are subtle, but never hard to see.

Traps we met: bits turn at random unless `b.q` is given; small `puff` clouds look like cotton balls (use `mist`); every
material needs its second version for the mirror picture (`compileMirrored`); shadow casters need a fixed `shadowSide`; a
`smoothstep` with its edges the wrong way round is undefined (use `fxS`); anything new an effect draws with has to be thrown
once in `rehearse`, or the picture stops for a moment the first time (run `ready.js`).

## The films of fire and smoke (`meshes/fx-*.webp`)

`sim.cpp` works out a small 3D fluid once; `pack.py` lays its frames out as one picture: red = heat, green = light, blue =
density. No outside material.

    g++ -O3 -march=native -fopenmp sim.cpp -o sim
    STIR=7 SS=4 BD=2.8 SC=1.55 PW=1.5 WH=.09 GLOW=2.2 EXT=22 ./sim fire fire.raw 128 256 64      python3 pack.py fire fire.raw 256 8 8
    STIR=10 WH=.09 ./sim puff puff.raw 128 256 56                                                python3 pack.py puff puff.raw 256 8 7
    ./sim burn burn.raw 96 256 52                                                                python3 pack.py burn burn.raw 256 8 5 --loop 40 --tall
    ./sim wisp wisp.raw 80 192 60                                                                python3 pack.py wisp wisp.raw 192 8 6 --loop 48 --tall
    GLOW=5 ./sim flame flame.raw 96 256 44                                                       python3 pack.py flame flame.raw 256 8 4 --loop 32 --tall
    EXT=1.7 STIR=20 WH=.15 BD=2.1 BR=9 EVERY=2 ./sim puff mist.raw 104 192 48                     python3 pack.py mist mist.raw 192 6 4

`FILMS` in `fx3d.js` says how each is played (size, speed, how hot, how dark its edges).

## Look at an effect

    node tools/fx/cards.js OUT --strip fire-burst victory.petals       twelve moments of each, 520 x 360

It plays the effect in the built game on a clock that stands still between two pictures, so the pictures are the same every
time and nothing is missed on a slow computer. Judge an effect on a real capture, never on an empty square. Options such as
the room, the set and the camera stand in `CARDS` at the top of the file.

## Is it ready ahead of time?

    node tools/fx/ready.js fire vortex/sand --set=murano --level=4

Plays the capture, the checkmate with its win, and the small cheer, and lists every program linked and every big upload in the
middle of them. Both lists must stay empty.

## The pictures on the cards (`meshes/fxcards-*.bin`)

    node tools/fx/cards.js OUT [part of an id ...]      films each effect at its best moment (47 pictures: about 6 minutes)
    python3 tools/fx/cards.py OUT --look                develops them, OUT/<id>.card.jpg, to look at
    python3 tools/fx/cards.py OUT                       packs them; OUT has to hold all of a family
    python3 build.py

Film a card again when its effect, its room or its set changes, and for a new effect add a line to `CARDS`:
`test/looks.test.js` fails while an item has no picture. The website's clips are filmed by `apps/website/tools/record-fx.js`.

Checks: `node test/looks.test.js` plays every family, form, trail and cheer headless and makes sure each ends by itself and
that a tap clears a win.
