# Website

The public site for Chackmate, served by `services/game-server` at `/`, with the families privacy policy at `/privacy` and the terms at `/terms`.

The audience is players of every age and their families, so the page is built to be safe as well as pretty: it sets no cookies, keeps only the visitor's language and tour choices in the browser's own storage, and makes no requests to other companies. Fonts, pictures and art are all inside the one HTML file. On chacklate.com, Cloudflare (the host) adds its cookieless Web Analytics beacon to every page; `privacy.html` says so (his choice, 2026-12-11).

| Path | What it is |
| --- | --- |
| `src/index.html` | Page template: the story, layout and the script that drives the live 3D table behind the page (the coach's lesson, the world-wonder picker and the turning sets). |
| `img/` | Pictures as WebP: `crest` (the logo, the game's 3D knight), `<era>-hero` and `salon-hero` (the rooms from the home-screen camera; the page shows two, until its live table is drawn: the coach's place and the puzzles', and the game makes its own pictures from all of them, `apps/web-prototype/tools/art-webp.py`), `isle-<era>` (the small pictures on the Worlds' strip, cut from the film stills), `item-<name>` (the Collect showroom), `pz-<module>` (the six puzzles of a training module, one strip) and `ic-<name>` (the page's icons, rendered in 3D by `tools/shoot-icons.js`). `og-1200x630.jpg` is what a shared link shows. |
| `film/` | The places the chapters happen in, the nine ages of the first screen and the nine worlds: stills taken in the game's own rooms with a film camera, and Rooky and his friends, who sit at the tables (see The film). Fetched beside the page by every build; the game server serves them at `/film/`. |
| `src/film.js`, `src/ages.js` | The ring of light in which one still turns into the next, and opens onto the live 3D table; `ages.js` runs it on the first screen, the Worlds part of `src/index.html` in chapter V. |
| `src/rooky.js` | Rooky at the live table: his figure drawn by the table's own renderer across the board. He breathes, blinks, looks about and talks. |
| `play.json` | The puzzles a visitor can play: five mates, three positions for each theme and six for each training module, picked from `packages/content` and proved with the game's engine by `tools/pick-play.js`. |
| `tools/icons3d.js`, `tools/shoot-icons.js` | The icons: colourful 3D objects (lacquer, enamel, velvet and gold, with the game's own Regency pieces) built from three.js primitives in `icons3d.js`, lit and shot in a studio by `shoot-icons.js` into `img/ic-<name>.webp` on a transparent ground. Each stands alone on the dark ground with a soft shadow. The icons the owner's mock-ups show (the hero four, Learn, Training, Puzzles, Progress, the friends, the details tabs, Rewards and Pricing: every name in `tools/icon-cuts.json`) are the mock-ups' own artwork with its own glow, cut with soft edges by `tools/cut-icons.py`; `shoot-icons.js` renders only the rest (the Collect tabs come from `tools/shoot-tabs.js`, which renders the game's own sets, boards and landmarks). The house rule: icons are 3D illustrations, never flat line glyphs. |
| `guide.json`, `audio/` | Rooky's guide, built like JongClub's guided game: a card in the bottom right that says one line per section as the reader reaches it (`{coach}` is the coach's name from `packages/content/campaign.json`), and the recorded MP3s. The voice is off until someone taps the speaker. The page carries only the English section lines, so that the tour starts at once; the pitches and every clip in another language are fetched when they are needed. |
| `tools/render-art.js` | Draws the crest, animal portraits and era banners with the game's own `art.js`, and the colourful place badges of the Wonders passport from `tools/place-icons.js`. |
| `src/site.css` | The website's styles, on the shared style guide's tokens (`packages/style`, README there). No styles go in the page or in fixed `style=""` attributes. |
| `build.py` | Inlines the game's fonts, its 3D renderer (three.js, `kit3d`, `pieces3d`, `world3d`, `scene`), `img/`, the art and the facts from `packages/content` (eras, coaches, sets, rooms, counts) into `index.html`. |
| `fx/` | The details showcase's clips, recorded from the game's own 3D table by `tools/record-fx.js`: `<id>.mp4`, its poster `<id>.jpg`, and for sound packs `<id>.lands.json` (when each piece lands, so "Hear it" knocks in time). Served at `/fx/`. |
| `index.html` | The built page, committed. CI fails if it is stale. |
| `privacy.html`, `terms.html` | Written by hand, not built. |

## Commands

Needs Python 3 (with Pillow to make new pictures, and with Pillow and numpy for `--preview`) and Node 22.

```sh
python3 apps/website/build.py                      # rebuild index.html after changing src/, img/ or packages/content
python3 apps/website/build.py --preview /tmp/site  # stand-alone copy (index, privacy, terms) that links to the hosted game
```

The modelled piece sets load their meshes from `meshes/<pack>.wasm` beside the page (`.txt` for an older pack; the files are the game's `apps/web-prototype/meshes`). `--preview` copies every pack of the web list, since the Collect showroom draws each set live on its stage; a served site must host them there too, or those sets fall back to their coded pieces. Textures 2048 px wide or more go at half size. A pack only the showroom needs (`table_packs` in `build.py` lists the others, whose sets stand on the page's own table) leaves out the lighter meshes the table would use. The finished rooms (the game's `src/rooms3d.js`) come the same way, as `meshes/room-<id>.wasm`, and fall back to their coded rooms. A visitor never waits in a coded room, though: a picture of the place stands in for the first table until its finished room and pieces are there, the puzzles keep the room before them until the Salon has come, and a chosen world stays behind its film still. The place the story comes to next is fetched as soon as the one before it is up, and unpacked while a solid chapter hides the table (`prepareNext` in `src/index.html`). Out of sight the table rests.

Rooky's clips and the characters' voices go beside the preview's page as their own bytes joined into a few files (`audio/<lang>/lines.wasm` for the section lines, `audio/<lang>/part-<n>.wasm` for the pitches, `audio/voices/<lang>.wasm`; the page plays a clip as its bytes of a file), since the Claude preview's host caps how many files a page may serve. That host also takes a page of 16 MiB and 256 MiB a version: build its copy with `--max-mib 256`, which stops when the page is too heavy. Over the 256 MiB, the build first writes the packs only the showroom needs with lighter textures, a step at a time and no further than it has to (at the first steps the pieces look the same full screen and zoomed in). With seventeen finished rooms that is not enough, so Rooky's pitches go next, one language at a time and never the English ones (the device's own voice reads them there). Only then does it leave out finished rooms, largest first (they show as the game draws them without their pack): those only the Collect showroom has before those of the nine worlds, and never the three the story stands in, which are the hero's, the Grand Cocoa Salon of the puzzles and the first world's. The story site's copy (`deploy/stage.py`) is built without a cap and keeps every room, every texture and every recording.

## New pictures

The era pictures are rendered from the game itself, so they always match it. After changing a set, board or room, rebuild the game and run:

```sh
node apps/website/tools/shoot.js [crest,egypt,venice,...]   # PNGs in tools/out (Playwright, SwiftShader: about 3 minutes for all)
python3 apps/website/tools/to-webp.py                 # into img/
python3 apps/website/build.py
```

`shoot.js` sets `window.__SHOT`, hides the menus and uses the table directly: the home-screen camera with the board pushed down (`hero`, for each era and for the Grand Cocoa Salon, the room every player starts in: `salon`), `__view.snapshot` for the set on its pedestal, the black gold-and-silver knight alone for the crest (`to-webp.py` puts it on the ruby disc), and the rank emblems of the Progress chapter's rank road (`ranks`: the starting set's white piece of each rank in its first step's bronze, the Grandmaster in gold, as the game's `rankEmblem` draws them). Re-shoot `ranks` when the starting set changes. Keep each picture under about 140 KB: the preview's page has to stay under 16 MB.

Two more kinds of picture have tools of their own:

```sh
node apps/website/tools/shoot-og.js                         # img/og-1200x630.jpg, from film/place-closing.webp
node apps/website/tools/shoot-puzzles.js [openings,time]    # img/pz-<module>.webp, close-ups of the module's six positions
python3 apps/website/build.py
```

- **The puzzle pictures** show the starting set and board: shoot them again when either changes, and after `tools/pick-play.js` has picked new positions.

## The film

Every chapter happens somewhere, and a visitor sees the place before its cards: Rooky's table at the Taj Mahal, training in Rome, progress over Manhattan, the friends on a terrace in Paris. The pictures of these places are stills of the game's own finished rooms, boards and sets. Nothing in them is painted or generated: `tools/film/shoot.js` opens a built page, dresses its live table for the shot and exposes one and the same frame many times, each time from another point of the lens and of the lamps. That gives a still the soft shadows, the depth of field and the clean edges that a live frame has no time for.

| In `film/` | What it is |
| --- | --- |
| `age-<era>-wide`, `-tall` | The first screen: nine ages from one and the same camera, so the table stays where it is while the world round it changes. |
| `world-<era>-wide`, `-tall` | Chapter V, each from where the live table's own camera rests in that world (`tools/film/seats.json`), so that the ring of light can clear the still away from the table. |
| `place-<chapter>` | A chapter's backdrop. `place-friends-front` is what stands before the friend across the board, and `place-closing-tall` the closing picture for upright screens. |
| `rooky`, `friend-<id>` | The figures at the tables, cut out of the owner's character sheets by `tools/cut-figure.py`. |
| `ages.json`, `worlds.json`, `ages-wide` and so on | What the ring has to know: the cameras, and a small grey map of each still (how far the ring runs to a spot, and how near the spot is). |

```sh
python3 apps/website/build.py --preview DIR && python3 -m http.server 8000 --directory DIR &
cd apps/website/tools/film
python3 shots.py worlds shots.json wide egypt,rome              # the shot list: ages, worlds or places; wide or tall; names
node shoot.js http://127.0.0.1:8000/index.html shots.json RAW   # the raw frames, two to eight minutes each without a graphics card
python3 develop.py RAW                                          # film/<name>.webp, and img/isle-<era>.webp
python3 maps.py worlds RAW                                      # film/worlds.json and its two sheets, once all nine are in RAW
python3 ../../build.py
```

Take a still again after a change to its room, board or set (`shots.py` says what stands where), and the worlds also after a change to their framing (`LANDMARK` and `showcase` in `src/index.html`, which keep each landmark clear of the title at every window size): run `seats.js` first then. `build.py` stops when a still is missing.

## The puzzle panel

Everything around the puzzle table is one selection: the big card's small line is the family (Puzzle themes, or the training module), its title is the name of the pressed card below, the chip names the module, and that card's position stands on the board. A new module needs six positions in `MODULES` of `tools/pick-play.js`, each with a name that says what it shows, a line in `MOD` in `src/index.html`, its strip of pictures and its words in the nine languages.

The icons are rendered the same way, from `ICONS` in `tools/icons3d.js` (the shapes, their materials and the camera's angle for each):

```sh
node apps/website/tools/shoot-icons.js [coach,lessons,...]   # img/ic-<name>.webp, 440 px, and a contact sheet in tools/out/icons (under a minute for all)
python3 apps/website/build.py
```

### Icons cut from the mock-ups

`tools/icon-cuts.json` says where each icon is in which mock-up (kept in the project's files under `website-refs/` and `characters-ref/`, read from `$ICON_REFS`, default `/mnt/project-files`) and how to cut it. `tools/cut-icons.py` enlarges the cut (Swin2SR x4 where the page needs more pixels than the mock-up has, at `$SR_MODEL`; Lanczos otherwise), fits the card's own ground under the icon and writes each pixel as a colour and an opacity that give back the mock-up exactly on that ground. The object is opaque; its glow, shadow, sparkles and floor stay see-through, so there is no cut edge, halo or blotch. Round badges keep a solid disc with their glow made even all round, the friends are solid inside their outline, and things in the way (Premium's ribbon) are replaced from the other half of the icon. The object fills two thirds of each square picture and the page draws the pictures 1.44 times their box (`scale` on `.ic3d`), so the glow spills softly past the box.

```sh
SR_MODEL=/path/to/swin2SR-x4.onnx python3 apps/website/tools/cut-icons.py [names]   # img/ic-<name>.webp and tools/out/icons/cuts.png
python3 apps/website/build.py
```

Put the page's card colour close to the mock-up's ground under each icon: the see-through glow takes the page's colour.

## The details showcase's clips

Each tab plays two items from `FX_DEMOS` in `build.py`. Effects, trails, clocks and sound packs are real footage of the game: `tools/record-fx.js` opens the built game in Chromium, sets the table up the way the Collection's "Try on the table" preview does, and saves every frame on a fake clock, so SwiftShader's slowness never shows (two to five minutes a clip). Avatars and frames are the game's medal art, drawn on the page.

```sh
python3 apps/web-prototype/build.py
node apps/website/tools/record-fx.js [ids]   # default: every effect in FX_DEMOS
python3 apps/website/build.py
```

## The coach's audio guide

The clips are recorded offline with Kokoro-82M in Rooky's voice from the game ("Toby", the Kokoro blend `am_puck,am_liam`), using the same setup as `tools/voice/record.py`:

```sh
HF_HOME=... python3.12 apps/website/tools/record-guide.py   # audio/<section>.mp3 and audio/index.json
python3 apps/website/build.py
```

`build.py` stops if a clip no longer matches its line in `guide.json` or the coach's name, so after renaming the coach or changing a line, record again.
