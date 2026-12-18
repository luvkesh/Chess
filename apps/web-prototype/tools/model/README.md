# Modelled piece sets: how a set is rebuilt

The owner's bar (said many times): every set must match its reference picture to about 99%,
with super-high-quality models, minute details, natural scratches, shiny gems and intricate
patterns. Pieces built from simple shapes in code were rejected as "kiddish and similar", and
the first picture-based Forest set was called "ugly, ugly, ugly" for being blurry and smeared
with flat sides. Nothing ships unless it is clearly more beautiful than what is live.

This folder holds the tools. The work for one set is always the same four steps:

1. **Hero pictures**: one clean, sharp picture per piece (12 a set).
2. **Set module**: `sets/<id>.py` says how each piece is shaped and painted from its picture.
3. **Build and judge**: build the mesh pack, shoot it in the game, lay it beside the live set
   and the reference.
4. **Ship**: PR, merge on green CI, republish the game, tell the website thread.

Step 1 is the long one and the one everything else depends on, whichever 3D method turns the
pictures into shapes. Do it first and do it well.

## Rules that are not up for debate

- **Match the reference.** Where a set has a reference picture, the hero picture is that piece
  redrawn sharper, not redesigned. Keep comparing side by side.
- **Franchise-inspired sets stay original** (`elves`, `sunshadow`, `galactic`): the owner's
  pictures for them are close copies of Warcraft, Mario and Star Wars, so they set the mood
  only. No franchise names, logos, characters or signature props. Design new figures.
- **Children's game, premium, never casino.** No gore, nothing frightening beyond storybook.
- **New downloads need the owner's OK in your own thread, naming the tool.** Already OK'd:
  Blender (bpy), Segment Anything, TripoSR, SDXL-Lightning, TripoSG, TRELLIS. Hunyuan3D is refused
  (its licence excludes the EU, UK and South Korea); check a tool's licence before asking.
- **Never spend the owner's credits** (Tripo, Rodin, Meshy) without their word for that use.
- **Shared code is owned by the recipe thread.** Do not edit `kit.py`, `classic.py`,
  `build.py`, `hero.py`, `tsr.py`, `sam.py`, `pack.py` or this file in a set thread: several
  threads build from them at once. If a set needs something they cannot do, put the special
  case in your set module, or ask the recipe thread ("Remodel new sets to match references").
- **One thread per mesh pack.** A pack is one file, `meshes/<pack>.bin` (older packs
  `meshes/<pack>.txt`), rebuilt whole; two threads changing the same pack cannot be merged. The split is in the table at the end.
- **Every piece fits its square** and king > queen > the rest in height. `build.py` enforces
  this at build time; do not work round it.

## 0. Setup (once per container, about 20 minutes)

```
bash apps/web-prototype/tools/model/setup.sh
```

It makes two Python environments and fetches the models (18 GB; see the script's header for
what and where). The container's disk allowance is about 39 GB: `df -h /` shows what is left.
Everything runs on the CPU. Reference pictures the owner uploaded are in
`/mnt/project-files/uploads/hearth/` (files named by id, no extension, all PNG).

## 1. Hero pictures

A hero picture is the whole piece with its base, alone, upright, seen from the front, on a
flat mid-grey backdrop with clear grey all round: 896 x 1152 for a picture redrawn from a
reference, 768 x 1024 for a designed one, `tools/model/pics/<set>/<side>-<type>.jpg`
(`w`/`b`, `k q b n r p`), with its outline beside it as `<side>-<type>-mask.png` where the
tools saved one. Knights may stand side on. Look at `pics/forest/` and `pics/army/` for the
standard.

How a picture becomes a shape: section 5, true 3D. It is the method for every set now. The
owner on the picture-on-shape rebuilds of sections 2 and 3 (27 Nov): "hardly any difference",
"very low quality". Do not spend more hours on those; the hero pictures carry over as they are.

### A set that has a reference picture

```
cd apps/web-prototype
/opt/bv/bin/python tools/model/picture/cutouts.py navy /tmp/cut/navy     # RGBA cut-outs + a check sheet + HEIGHTS
```

Look at `/tmp/cut/navy/navy-cutouts.jpg`. A cut-out with a neighbour's arm in it, a missing
staff or a chopped foot gives a bad picture however long it is redrawn: fix the set module's
boxes and Segment Anything points first (`neg=` points on the neighbour, `add=` strokes down
a staff). Keep the printed `HEIGHTS` for step 2.

Write a jobs file, one line per candidate (tabs between fields):

```
navy-w-k-s7	/tmp/cut/navy/navy-w-k.png	0.55	7	chess king, ivory marble with gold leaf crown and ruby lozenges, turned Staunton shape, on round plinth, premium collectible, crisp fine detail, studio photo, plain grey background
navy-w-k-s11	/tmp/cut/navy/navy-w-k.png	0.55	11	(same words)
```

```
~/.cache/chackmate/pv/bin/python tools/model/picture/i2i.py jobs.tsv /tmp/hero/navy     # about 25 s a picture
python3 tools/model/picture/contact.py /tmp/hero/navy-w.jpg 6 /tmp/hero/navy/navy-w-*-s7.png /tmp/hero/navy/navy-w-*-s11.png
```

- **Strength 0.55, two or more seeds a piece, and take the one that is still the same
  design.** The strength works in whole steps of four: 0.25 to 0.49 is one step (only
  sharpens a little), 0.5 to 0.74 is two (0.55 is the setting: crisp, and the design stays),
  0.75 and up is three (crisper still, but faces, crowns and ornaments are redesigned: not
  for a reference). Tried and dropped: a second pass, a larger frame, a tiled upscale; all
  came out softer or stranger.
- The cut-out's outline is held while the picture is drawn, and the reference's own colours
  are put back afterwards, so **the cut-out decides the result**: a plinth cut flat, a hole
  where a face was, a neighbour's sleeve, blocks left where a figure was set on a plinth all
  come through. Fix the cut-out, not the prompt. `i2i.py` saves the outline as
  `name.mask.png` and `pick.py` installs it beside the picture.
- Say what the piece is, its material and its colours. The prompt is read to 77 tokens, about
  55 words; the tail is silently dropped after that.
- Both armies of a set must still read as one set: same plinths, same style.

```
python3 tools/model/picture/pick.py navy w-k=/tmp/hero/navy/navy-w-k-45.png w-q=... b-p=...
```

### A set with no reference picture (design first, the owner chooses)

The owner asked for this in these words: "you can provide me images to choose which upscales
the design and quality". For The Royal Army they were shown three directions and answered "a
mix of all 3. The clarity of A, material and shine of B and the premiumness of C in one."
That blend is the house taste: **crisply carved shapes, rich glossy materials (enamel,
polished gold, real gems), and a luxury finish (marble, inlay)**. `pics/army/` is the result.

1. Read the set's entry in `src/pieces3d.js` (`SETS.<id>`: name, era, story and one line per
   piece). Keep the set's idea, colours and which figure plays which piece. Upgrade the
   design and the quality; do not change what the set is.
2. Write prompts: the piece first, then material and colours, then one tail for the whole
   set. The Royal Army's, as a pattern:
   `Indian Maharaja chess king, full standing figure head to feet, jewelled crown, beard, one sceptre, crisp carved ivory marble figurine, glossy saffron enamel robe, polished gold inlay, rubies, round marble and gold plinth, front view, centered, studio photo, plain grey background, highly detailed`
   and for the dark army the same with `black marble`, `indigo enamel`, `emeralds`.
3. `picture/gen.py jobs.tsv OUT` with 3 or 4 seeds per piece (the same seeds for every piece).
   Choose per piece. Throw out anything with two heads, extra arms, a cropped top, no base, or
   a second figure. A whole figure must show head to feet.
4. Make one sheet for the set (`contact.py`, white row over black row, k q b n r p), save it
   to `/mnt/project-files/set-remodel/designs/<set>.jpg`, and show it to the owner in your
   thread with a decision card ("Use this design", "Change it": they say what). Recommend
   yours and keep working on it while you wait; a design is easy to redo.
5. `pick.py` the chosen pictures into `pics/<set>/`.

## 2. Set module

**A set that already has a module** (the 17 built from references): keep its `SPEC`, `LOOK`,
`HALF` and `SIDED`, and give its builders the hero pictures instead of the small cut-outs.
Rename the old `refs()` to `source_refs()` (cutouts.py still needs it) and add:

```python
import hero
HEIGHTS = {'w': {...}, 'b': {...}}        # printed by cutouts.py

def refs():
    return hero.refs(hero.pics('navy'), HEIGHTS)
```

`SPEC` heights are fractions of each piece's height, so they carry over; check every piece
all the same, because a redrawn picture can move a collar or a crown line by a few percent.
Pieces the old module stacked from parts (a pawn made of the bishop's foot and a pearl) now
come from their own hero picture like every other piece.

**A new set** gets a module like `sets/forest_hero.py`: hero pictures in, and per piece
either `classic.build(t, refs, SPEC)` (turned bodies, crowns, rooks with merlons, figures on a
turned plinth: read `classic.py` and the existing sets for the kinds) or `hero.build(t, refs)`
(the whole picture as one rounded relief; set `HERO = True`). Turned pieces (anything that is
round like a Staunton piece) should be turned: they are true 3D and look right from every
side. Add `mesh: '<pack>'` to the set in `src/pieces3d.js`.

The 3D method itself (how a picture becomes a shape) is section 5, true 3D, and it is the
method for every set now: the hero pictures carry over as they are.

## 3. Build and judge

```
cd apps/web-prototype
git stash -u; python3 build.py; node tools/model/shots.js navy /tmp/shots/navy-live; git stash pop   # the live set, once
/opt/bv/bin/python tools/model/build.py classic1 navy sapphire fantasy opulent    # the whole pack, about a minute a set
python3 build.py && node tools/model/shots.js navy /tmp/shots/navy-new
python3 tools/model/ba.py navy /tmp/shots/navy-live /tmp/shots/navy-new /tmp/shots/navy-ba.jpg
```

Open the sheet. The low board views at the bottom are the ones that count: that is the camera
the owner was looking through when they called Forest ugly. Ship only when the new set is
clearly better than the live one for every piece and in the low views. Check for: blur,
smeared or stretched paint, streaky bases, dark seams round the outline, a piece that reads
as a flat cut-out from the side, a face that came out wrong, a piece much smaller or larger
than its neighbours, and both armies telling apart at a glance.

To try a single set without rebuilding a shared pack, build it into a scratch pack
(`build.py tst navy`), point the set at it for the moment (`mesh: 'tst'` in `src/pieces3d.js`)
and never commit either.

## 4. Ship

- Branch as your thread says. Commit the hero pictures, the set module, the pack
  (`meshes/<pack>.bin`; `git rm` its old `.txt` if it had one), `src/pieces3d.js` if it changed, and the rebuilt
  `dist/chackmate.html` (`python3 build.py`). `dist/meshes/` is not committed: build.py copies
  the packs there for publishing, so each pack is stored once. A conflict in
  `dist/chackmate.html` is settled by taking main's and running `python3 build.py` again.
- PRs merge themselves once CI is green (the owner's standing approval).
- After the merge: republish the live game artifact from a clean checkout of main (the page
  plus `meshes/<pack>.wasm` as a file (build.py copies a `.bin` pack into `dist/meshes/` under
  that name: artifacts serve only known file types, and `.wasm` is served as raw bytes; it is
  not WebAssembly), and `"meshes/<pack>.txt": null` if the pack used to be a .txt, or for an
  old shared pack no set uses any more), and tell the website thread ("Improve
  website presentation and story flow") which packs changed, so it republishes them and
  re-shoots the set pictures.
- **Room in the game artifact.** One version holds at most 511 files and 256 MB, and its asset
  store (1 GiB) is full of voice parts. On 2026-12-10 the game held about 241 MB in 472 files,
  130 MB of it mesh packs. A pack is written as `.bin` (pack.py's version 2): the same content
  as the old base64 `.txt` a quarter smaller. Convert a shipped `.txt` pack losslessly with
  `python3 tools/model/pack.py tobin meshes/<pack>.txt`, then `git rm` the `.txt`. Drop an old
  shared pack from the artifact (`null`) as soon as its last set has moved to its own pack.
- **Which sets are on the web.** The owner chose full-detail packs (about 7 MB) and true 3D on
  the web for about 20 sets (2026-12-10): Regency, Staunton, the nine Journey sets (Pharaoh,
  Olympian, Imperial, Maharaja, Dynasty, Murano, Ruby & Pearl, Tsarina, Manhattan), the eight
  sets unlocked by level 10 (Sarsen, Marble, Norse, Robots, Harappa, Inca, Sun & Shadow, Cocoa &
  Gilt) and Forest. They are `WEB` in build.py. Every set is still modelled at full detail for
  the app and keeps its `mesh:` line; build.py puts on the page only the packs of the `WEB` sets
  and the packs in `KEEP` (live before the decision: Royal Navy, Fire and Ice, Light and Void and
  the older shared packs), prints which packs it leaves off, and tells the page (`CHACKLATE_OFF`),
  so a set whose pack is off shows its coded pieces without asking for the pack. A finished set
  outside the 20 needs nothing: commit its pack and its `mesh:` line, and do not publish its pack
  to the game artifact. `KEEP` shrinks when one of the 20 needs the room; only the sets lead
  takes a pack out of it, and tells the thread that owns it.
- Post one before-and-after sheet to the owner. Lead with the result.

## 5. True 3D (sculpted sets)

Each hero picture becomes a solid shape, the shape becomes the piece's mesh, and the picture
is painted onto it through the camera that fits it. Sides and back are painted from pictures
drawn for those views. `tsg.py` makes the shapes (the TripoSG weights, run by our own code;
the licence note is at the top of that file, and the owner OK'd shipping what it makes on
3 Dec), `sculpt.py` does the rest, `sets/forest_sculpt.py` is the module to copy.

```
bash apps/web-prototype/tools/model/setup.sh triposg         # once: the weights, 7.5 GB
cd apps/web-prototype
/opt/bv/bin/python tools/model/build.py tst navy=navy_sculpt  # lists the shapes it lacks, queues them, stops
~/.cache/chackmate/pv/bin/python tools/model/tsg.py           # makes them: about 10 minutes a piece on 4 cores
SCULPT_PLAIN=1 /opt/bv/bin/python tools/model/build.py tst navy=navy_sculpt    # fronts only, about 4 minutes a side
python3 build.py
VIEWS=low,pieces TRIAL=tst LOOK='{"clearcoat":0}' SET='{"face":"viewer"}' node tools/model/shots.js navy /tmp/shots/navy-3d
```

- **The module**: `SCULPT = True`, `SIDED`, `refs()` returning `hero.refs(hero.pics('<set>'))`,
  `LOOK` a side and `WORDS` (what each piece is, for the back and side pictures). `id=module`
  on the build line builds a trial module under the set's own id, and `TRIAL=<pack>` in
  `shots.js` stands the set on that pack for the screenshots, so neither the live module nor
  `src/pieces3d.js` is touched while you try things. `SCULPT_ONLY=w` (or `b`) builds one side.
- **Memory**: 15 GB. TripoSG and SDXL never run at the same time; a Blender build beside
  either is fine. A second SDXL beside the first gets both killed.
- **Disk**: about 39 GB. With TripoSG in, there is no room to spare: delete Segment Anything
  (`~/.cache/sam-h`, 2.5 GB) once the cut-outs are final, and do not fetch other threads'
  branches (each brings their packs).
- **Look**: the first trial came out dark and wet. Lumpy true shapes under a clearcoat mirror
  the room. Use `clearcoat: 0` in the set's `meshLook`, body roughness about 0.8, `emit` 0.3
  and no `gold_tone` in `LOOK` (see `forest_sculpt.py`). The game's room is warm: an ivory or
  white army wants a touch of blue (`'wb': (1.05, 1.0, 0.96)`, blue green red) and `emit`
  about 0.36 to keep its reference's hue (Forest's white measured 2 to 4 points too yellow in
  Lab b* without it). `meshLook.metal` 0.6 against 0.3 changed nothing worth seeing.
- **Level**: TripoSG now and then tips a plinth towards the viewer (Forest's white king stood
  on his front rim and the tip of his sword, his base sloped 14 degrees). `sculpt.level` finds
  the plane under the base and shears the lower part of the solid flat, fading out by
  mid-height so the figure stays upright, and cuts anything poking below; the build says
  "base sloped N degrees: stood level". Bases within 3 degrees are left alone.
- **Shards**: now and then TripoSG gives a piece as a thin skin in hundreds of shards, not a
  solid (Forest's black queen and rook from every start tried, its black pawn from the
  first). A module may give such a piece another start, `SEEDS = {'bp': 7}` (side, then
  piece); `tsg.py` carries the seed through its queue, and pieces on the default start keep
  their cached shapes. A shape still in more than 100 shards is mended: `sculpt.mend` takes it
  a hair thicker, where the shards join, and fills it slice by slice into one solid; the build
  says "shape came out as a skin in N shards: mended". Look at a mended piece close up.
- **Play mesh**: the table's mesh is the show mesh thinned after it is cut into patches, and the
  thinning keeps every seam. A noisy shape cut into a thousand patches cannot be thinned: it
  misses its cap and crumples (Imperial's white queen on one start). The build then says "play
  mesh missed its cap: the show mesh stands in". Try that piece on another start (`SEEDS`).
- **Size**: build.py fits every piece inside 0.94 of its square, and a king whose cape flares
  past his plinth then shrinks the whole set (Forest came out a fifth smaller than the live
  set). A module may set `SQUARE` (Forest: 1.02); then run
  `/opt/bv/bin/python tools/model/room.py <pack> <set>`, which stands every two pieces that can
  meet side by side, either army, and prints how much of the gap they fill. Keep the worst at
  0.97 or under (the live Forest set's was 0.97, Navy's 0.83); at 1.06 Forest's white king and
  a black druid touched.
- **Paint**: a side's atlas is 4096 x 2048. Surface the front picture shows is laid out at
  full scale and the rest finer or coarser by what can be seen of it, so the front lands at
  about 0.85 of the picture's own resolution. A soft picture gives a soft piece: the hero
  picture is the limit.
- **Specks**: a patch of under 40 texels gets no place of its own in the atlas; its triangles
  sit on the middle of the face they join and take that face's colour. Packs built before
  11 Dec 2026 left them as points the packer set anywhere, so 2 to 5 in 100 of a set's
  triangles (up to 13 in 100 of one piece) took the colour of some other part: gold flecks on
  Cocoa and Gilt's enamel, pale ones on Forest's knight, worst on creased and noisy shapes.
  Rebuild such a pack, or repair it as it is with
  `python3 tools/model/pack.py specks meshes/<pack>.bin`: it moves only those triangles onto
  the faces they touch (the pictures and every other triangle stay as they were, and a second
  run moves none). It touches only sets sculpt.py made (the ones with a normal map): a set
  kit.py built may map a whole face to one point of its atlas on purpose. Every sculpted pack
  on main was repaired this way on 11 Dec 2026.
- **Metalness is written to blue**, where three.js reads it. Packs built before 4 Dec 2026
  kept it in red only, so their metal renders as metalness 0 until they are rebuilt; a rebuild
  shows gold, brass and chrome as metal, at the strength the set's `meshLook.metal` gives
  (0.3 when it gives none), so look at a rebuilt set again before it ships.
- **Facing**: give the set `face: 'viewer'` in `src/pieces3d.js`. Both armies then face
  whoever is looking, as the owner's reference boards show them, and turn round when the board
  is turned, so players see the fronts, which are painted straight from the hero pictures.
  Leave `TURN` empty so each piece stands as its picture shows it (Forest's knights show their
  flanks, as on the owner's board). `SET='{"face":"viewer"}'` tries it in `shots.js`.
- **Backs and sides**: with `face: 'viewer'` the backs are seen only when someone turns the
  camera right round, and the sides at an angle; fronts first. Without `SCULPT_PLAIN` the build queues a clay render of each piece's back
  (then, in a second round, its sides) under `~/.cache/chackmate-views/todo`, stops, and
  `picture/i2i.py ~/.cache/chackmate-views/todo/jobs.tsv ~/.cache/chackmate-views` draws them.
  Strength 0.55 keeps each back true to its shape; 0.8 redesigns it (a different collar,
  ghost outlines) and the paint no longer fits the solid. Build fronts first and judge those.

## 6. Modelled pieces (crisp turned, squared and faceted shapes)

The free model melts machined pieces: soft plinths, blunt battlements, gold smeared into the
body (Light and Void's redo, 10 Dec: "only 10% there"). A piece that is turned, squared or
faceted is drawn from its hero picture's outline instead (`turn.py`): every edge stays crisp,
and it is painted in its true materials (polished gold as metal, glazed enamel, clear gems,
light), with natural wear in the finish (a cloud of polish, fine scratches). Organic parts (a
horse's head, a figure) still come from the free model, stood on a modelled base. Worked out
on Cocoa & Gilt option C (`sets/cocoagilt_c.py`, the module to copy) after group 3's grid for
Light and Void.

```
cd apps/web-prototype
/opt/bv/bin/python tools/model/peek.py cocoagilt_c /tmp/peek.jpg       # each modelled piece beside its picture, in a minute
/opt/bv/bin/python tools/model/build.py tst cocoa-gilt=cocoagilt_c     # queues any free-model part, as in section 5
SCULPT_PLAIN=1 /opt/bv/bin/python tools/model/build.py tst cocoa-gilt=cocoagilt_c
```

- **The module**: `MODELS = {type or side+type: fn(ref) -> turn.Shape}` and
  `MATERIALS = {side: [turn.mat(colour, finish), ...]}`, one entry a label (BGR; finish a
  `kit.MATERIALS` name or (roughness, metalness); `glow`; `wear`, 1 by default and none on gems).
  Pieces not in `MODELS` come from the free model as in section 5, so a set can mix the two.
- **Draw from the outline**: `turn.trace(r, h0, h1)` is the picture's outline between two
  heights (shares of the piece's height), a smooth curve through its rows (a polyline would
  kink a polished body every few rows and its reflections would break into rows of glints);
  `S.lathe(prof)` turns it, `sides=4` squares it, `sides=8, phase=pi/8` facets it,
  `scale=fn(phi, h)` gives lobes, creases, flutes and wings. `S.square`, `S.box`, `S.plate` (a
  cross or crest facing the player; `side=True` for one facing the side, so a star reads from
  every side), `S.crown` (points round a rim), `S.beads` (a ring of beads), `S.chain` (beads
  anywhere: a necklace's swags, cabochons, drops), `S.ball`; `S.paint(S.band(h0, h1), label)`
  lays a material on a band and `S.cut` sinks a recess (a lattice's gaps; give it a field, not
  cells, or the recess steps). Read the numbers off the picture row by row.
- **Measure on the front faces**: the drawings look down a little, so a plinth's top face shows
  above its front edge. Take a plinth's height where its front face ends, not where the
  outline does (Cocoa & Gilt's king: front face to 0.080 of the height, outline to 0.126).
- **A clean outline first**: a turned piece is only as true as its cut-out. Where Segment
  Anything cut a dark part badly, cut the drawing again by colour (`remask.py`, which can also
  mirror the clean half) and look at its check picture.
- **Check before building**: `peek.py` gives each modelled piece's outline match (IoU). Aim for
  0.97 or better on turned pieces; the drawings' perspective (plinth tops) keeps a few points
  off 1. Then build and shoot as in sections 3 and 5.
- **Free-model parts**: `S.free(r, h0)` takes the free model's solid of the picture above
  height h0, fitted to the picture's outline there, painted from the pictures (label
  `turn.PICTURE`). Modelled pieces get no back and side pictures and their camera is not
  turned: they stand as drawn, their materials going all the way round.
- **One design, two armies** (the colour sets): `SHAPE_FROM = {'w': 'b'}` shapes both from the
  drawing and `MATERIALS` dresses each army. A part painted from its picture needs the other
  army's picture recoloured (`recolour.py`, its gilt or with `white` its porcelain); its shape
  still comes from the drawing.
- **In the game**: gilt is metal, so the set's `meshLook` in `pieces3d.js` needs `metal: 1`
  (Cocoa & Gilt: `{clearcoat: 0, metal: 1, env: 1.1}`); at the default 0.3 polished gold reads
  as yellow plastic. Shoot with the same look (`LOOK=...` in section 3).
- **Memory**: a modelled piece's grid holds up to 70 million cells and a build peaks near
  6.5 GB. Never beside SDXL.

## 7. Blender pieces (`bl.py`): the method since 2026-12-11

The owner, 2026-12-11: "All models are not close to the references. Can you use blender to
match exactly." Fields on a grid (section 6) and the free model (section 5) both soften a
machined piece, and colours painted on from a picture smear (the live Royal Navy's gold patches
over its marble). From now on a piece is built the way a 3D artist builds it: every part its
own Blender mesh in its own material, matched to the owner's picture and checked against it.
**Every set thread holds its merges until its pieces pass this check.** Runs in Blender's
Python in the cloud (`/opt/bv/bin/python`, bpy 5.3); nothing runs on the owner's computer.

**Cut-outs from the owner's own picture.** Where the owner gave a reference, the check is
against that picture, not a redrawn hero picture (the redraws changed proportions and crowns):
cut each piece from it with Segment Anything into `pics/<set>-ref/<side>-<type>.png` plus
`-mask.png` (holes filled; nothing below the foot line, which is the table's reflection).
Royal Navy's are in `pics/navy-ref`. A set with no reference uses its approved design picture.

**A set module** `sets/<set>_bl.py` (worked example: `sets/navy_bl.py`, queen and rook):

```
PICS = 'tools/model/pics/navy-ref'
TILT = 4.0                         # how far the picture's camera looks down (degrees)
MATS = {'w': {'body': bl.mat(BGR, rough, coat=.7, veins=...), 'gold': ..., 'gem': bl.gem(BGR)}, 'b': {...}}
PALETTE = {'w': {'gold': [BGR samples as the picture shows gold, light to dark], 'body': [...], ...}}
MODELS = {'q': queen, 'r': rook}   # or 'wq' for one side; fn(P) builds the piece's parts
```

**Read the piece first**: `bl.py ruler pics/<set>-ref/w-q.png /tmp/w-q.png 4` draws a height
ruler (every 0.01, side contour) and x ticks over the cut-out. Write the parts list from it.
Features on the front of a part show lower than the ruler by radius x sin(tilt):
`P.seen(h)` turns such a reading into the true height.

**The parts** (`P` is a `bl.Piece`; heights 0 foot .. 1 top, radii in heights):
- `P.fit(h0, h1)`: the outline traced and corrected until a turned body, seen from the
  picture's tilted camera, has the picture's outline (smooth spline, real steps kept).
  `core=True` traces only the run through the axis (a finial between crown points).
- `P.lathe(prof, [(up to h, material), ...], name=, sides=, phase=)`: a turned part, each
  stretch its own material; `sides=6, phase=pi/6` a six-faced tower with a face to the front.
  `bl.groove(prof, h, width, depth)` cuts the line between two gold discs; `bl.fillet` rounds
  corners of a hand-drawn profile.
- `P.gem(h, phi, half_w, half_h, mat, cut='rhombus'|'kite'|'oval'|'round', bezel='gold',
  upright=)`: a faceted stone in a metal setting on a part's surface (`upright` turns it to
  face the viewer where the surface slopes, as the pictures show stones).
- `P.crown(h0, h1, r0, r1, n, mat, shape='flame'|'rhombus'|'arch', gem=, only=)`: crown points
  leaning out from the band, gold rim wire round each, a stone in each.
- `P.meridian(phi(h), h0, h1, mat, radius)`: a wire up a part: ribs, seams, leaf edges.
- `P.lines(PALETTE, 'gold', box)` / `P.ribs(...)` then `P.wire(lines, 'gold', radius, mirror=,
  repeat=)`: the picture's own gold lines (scrolls, filigree) as raised round wire, each point
  put on the part where the front view sees it.
- `P.relief(PALETTE, 'gold', box, 'gold', depth)`: the picture's shapes of a colour (a
  fleur-de-lis, a shield's border, a crest) raised from a part, outlines and holes kept.
- `P.knots(h0, h1, n=, body=)`: a Celtic knot band drawn round a turned part (two weaving
  strands, wires above and below, a wheel medallion at the front) where the picture is too small
  to trace one.
- `P.notches(part, h, phis, width, inner=)`: crenels cut through a part (boolean), edges rounded.
- `P.pilaster(phi, h0, h1, w, out, mat, body=, foot=, shift=)`: a square, flat-faced rib up a part
  (a rook's pilasters; `shift` for gold strips along its edges, `foot` to flare it out at its foot).
  `TILT` may be a dict by side and side+type (`{'w': 12, 'bp': 10}`) when pieces stand at different
  depths in the picture.
- Ornaments (from the royal and jewel sets): `P.gold_rows(h0, h1)` reads lathe spans from the
  picture (each height's middle strip gold or body); `P.fluted_body(prof, spans, [(h0, h1, n,
  depth)])` a turned body with true concave flutes; `P.lobes(h, n, a, b, c)` carved lobes round a
  band; `P.leaf(h0, h1, phi, half_w)` a raised acanthus leaf with a vein; `P.scroll(h, phi, size)`
  a C-scroll of wire; `P.blob(c, (T, N, U), radii, mat)` a pearl or bead; `P.plate(h0, 1.0, thick,
  mat)` a flat cross or star cut from the picture's own outline (a hand-made finial that stops
  short of the picture's top shows as blue there).
- `P.tube(points, mat, radius)` and `bl.make(name, verts, faces, ...)` for anything else; any
  bpy modelling is fine inside a model function (modifiers, booleans, curves): add the object
  with `P.add(ob)`.

**More of the kit** (all in `bl.py`; the docstrings say more):
- Pictures: `DETAIL = 'tools/model/pics/<set>'` reads lines, gold and emblems off the sharper
  hero picture laid onto the cut-out (`Pic.register`; its `-mask.png` from `bl.py mask PIC`);
  `STRAIGHTEN = True` stands a leaning cut-out upright; turned pieces are evened side to side
  where Segment Anything bit into one side (`TURNED = False` to stop it).
- The camera: `TILT` (degrees down, a far camera) or `EYE = (distance, height)` in piece
  heights for a near one (Royal Navy's lineup is `(6.0, 0.15)`: a regular crown then shows its
  front points higher than its side ones, as that picture does). A dict by side and side+type
  works too, as for `TILT`; a piece whose picture came from elsewhere (Royal Navy's pawns are cut
  from their hero pictures: the lineup has none) gets `None` there and falls back to its `TILT`:
  `EYE = {'w': (6.0, 0.15), 'b': (6.0, 0.15), 'wp': None, 'bp': None}`.
  `P.pic.front(h)` turns a ruler reading on the front of a part into its true height.
- Finding things in the picture: `P.pic.salient()` (gold by its contrast with what is round it,
  which colour classes miss on warm-shaded ivory), `P.pic.emblem(box, mirror=True)` (an
  emblem's shape in a box, cleaned and made symmetric), `P.lines(..., mask=)`.
- Parts: `P.crown_wall(h0, valley, peak, r0, r1, n, gem='gem', radius=, bottom=)` (a crown of
  rhombus points, each a stone in a gold frame wrapped onto the wall; `radius` a function of
  height, e.g. the picture's own width where the points stand on the outline);
  `P.lathe(..., scallop=(n, depth, phase))` (a fluted or lobed body); `P.relief(..., onto=)` and
  `P.wire(..., onto=)` put details on any part, turned or not.

**Knights and figures** (anything carved rather than built: a horse's head, a mitre, a robed
figure, a breaking wave): `P.figure(cut=, top=, gold=, smooth=)` takes the free model's shape
of the DETAIL picture (its `-mask.png` from `bl.py mask`; the first run queues it, then
`~/.cache/chackmate/pv/bin/python tools/model/tsg.py` makes it in 5 to 13 minutes, never beside
a build), sets it in the piece's frame through the detail picture's registration, warps it
until its outline is the cut-out's, remeshes it clean and keeps only heights `cut`..`top`, so a
carved band can sit on a lathed body. `gold`: a 0/1 mask of the detail picture (see `_gold()`
in navy_bl.py) whose faces take the gold material, both sides alike. Then add what the free
model softens as real parts: eyes, collar borders and scrolls with `P.wire(..., onto='figure')`
and `P.relief(..., onto='figure')`. Royal Navy's knight is the worked example (0.981).

**The check** (each piece rendered in Cycles from the picture's camera beside its cut-out):

```
/opt/bv/bin/python tools/model/bl.py navy_bl /tmp/navy.jpg qr w      (from apps/web-prototype; ~10 s a piece)
```

Each row: the cut-out | the render | the outlines over each other (red: the model only, blue:
the picture only) with the IoU, and under each score the height bands that miss most (red and
blue, left and right). The picture is laid on the render by the camera's own scale, so a part
made too short shows as a miss where it is instead of stretching the rest. A piece is done at
**IoU >= 0.985 with every visible detail of the picture present** (count the crown points,
stones, bands, lines). Keep comparing side by side and fixing; the owner's bar is about 99%.
A small cut-out (under about 200 px wide) may stop near 0.975 when what is left is an even
one-pixel fringe; say so on the sheet.

**The game export** (`blpack.py`), once every piece of both sides passes the check:

```
/opt/bv/bin/python tools/model/blpack.py <pack> <set>_bl [<set>_bl ...] [--preview DIR]     (from apps/web-prototype)
```

Each piece is built exactly as the check builds it, set to its game height (`HEIGHTS` in the
module, in game units: copy them from the set's older module) and to the square, then made
into its game mesh: one clean skin of the whole model (a voxel remesh, so wires, stones and
bands become one surface), thinned to the 'show' and 'play' budgets and unwrapped into its
cell of its side's atlas. The full model is then baked onto it in Cycles: colour (marble veins
included), roughness, metalness, glow (stones glow a little, so they catch the eye on the
table) and its shape as an object-space normal map, so filigree, facets and wires the thinned
mesh lost still catch the light. About 30 seconds a piece; never beside TripoSG. It writes
`meshes/<pack>.bin`; a set's module may name its game id (`SET = 'navy'`, default: the module
name without `_bl`). `--only qr` and `--sides w` narrow a trial, `--preview DIR` saves the atlases.

The maps are a real material, not a photograph, so the set's entry in `src/pieces3d.js` gets
`meshLook: { metal: 1, baked: 0, clearcoat: 0.3 }` (the defaults, 0.3 metal and a tenth of the
atlas as its own light, suit the older photographed atlases). The game shows a set's modelled
pieces only when its pack has both sides. To look at it in the game before shipping, name the
pack `tst<set>` (scratch, never committed), run `python3 build.py`, then
`TRIAL=tst<set> LOOK='{"metal":1,"baked":0,"clearcoat":0.3}' node tools/model/shots.js <set> OUT`.
Royal Navy's queen and rook were the first through (2026-12-11).

Glass (Murano, crystal): put `GLASS = True` in the set's module. The parts whose material lets
light through (`bl.mat(..., glass=0.5)` or more) are then packed as a slot of their own,
`glass`, which the game draws with transmission (`meshLook.transmission`, default 0.85;
thickness 0.4, ior 1.5), tinted by the atlas colour, while gold beside it stays metal. Without
it, glass and gems stay in the one skin, glossy and lit as stones (every set before
2026-12-18). Test sheet: `/mnt/project-files/set-remodel/trellis/glass/glass-slot-test.jpg`.

## 8. TRELLIS + Blender (`trellis_cpu.py`): the free method since 2026-12-18

The owner, 2026-12-12, on the live sets shaped by TripoSG (section 5): "Every piece should look
like a royal piece of art. Not like badly crafted clay." Paid Tripo was planned on 2026-12-17
and dropped the next day ("I don't want to use Trippo. Can you give me a free alternative?");
the owner OK'd Microsoft TRELLIS ("OK TRELLIS"). TRELLIS (MIT) runs here on the CPU through
`trellis_cpu.py`: free, no daily limit, about 2.5 minutes a piece. The bar is unchanged: the
owner's picture, seen up close on the Collection turntable, and the owner says it matches
before a set ships.

**Which tool makes which part** (tried on Olympian, 2026-12-18: picture, TRELLIS alone and
Blender alone side by side in `/mnt/project-files/set-remodel/trellis/olympian/`):
- Sculpted parts, the ones a lathe cannot make: a knight's horse, figures, animals, faces,
  drapery. These come from TRELLIS. Its Olympian horse (ears, eyes, braided mane, a bridle in
  its own colours) is the best free model we have made.
- Turned and geometric parts: feet, columns and their flutes, bands, cups, crowns of points,
  crosses, merlons, mitres. These come from Blender (section 7). TRELLIS draws them rough
  (flutes like bark, bent crown points) and invents what the picture cannot show (an openwork
  hole in the back of Olympian's bishop), and nothing generated is as crisp as a lathe.
- So a knight is a lathed plinth with TRELLIS's horse standing on it; a king or a queen is
  Blender, unless its carving (a leaf crown, a figure on top) comes out better from TRELLIS,
  judged side by side.

**The inputs are the instructions.** TRELLIS reproduces what it is shown. One PNG per piece in
`/mnt/project-files/set-remodel/tripo-inputs/<set>/<side>-<type>.png` plus a `README.md`
(where each picture came from, its flaws; group 5 keeps its sets' in
`/mnt/project-files/set-remodel/group5-3d/tripo-inputs/<set>/`):
- the owner's own picture of that piece (`pics/<set>-ref` cut-outs, else the approved hero or
  design picture), at full source resolution, never recoloured;
- RGBA with a transparent background; the alpha is a clean mask: no floor, shadow, table
  reflection, neighbouring piece, or fringe of the old background; open gaps stay open;
- the whole piece, upright, in a front view (a side view where the design is a side view, as
  for knights and animals with riders);
- a picture that is cut off, hidden behind another piece, split by a mask gap or seen 3/4 gets
  a clean front redrawn first (section 1); say which in the README. A small piece cut from a
  lineup, seen turned, reads to TRELLIS as a flat relief on a backdrop: turn it to face front,
  mirror its fully visible half, then redraw it at 0.45 (the Light king, 2026-12-18: scripts
  and notes in `/mnt/project-files/set-remodel/trellis/lumen/w-k-front/how/`).
- Where a set has a hero picture of a piece (768 x 1024, one piece filling it), use it rather
  than a cut-out from the lineup: group 2 found 18 of 21 figures came out crisper from it
  (2026-12-18).
- Sets drawn after a franchise (Orcs and Elves, Sun Kingdom, Galactic) use their original
  redrawn designs, never the close-copy references.

**A run** (from `apps/web-prototype`; one at a time on a machine: a piece takes up to 13 GB of
memory, so never beside TripoSG, `blpack.py`, a game shoot or a Blender render of a big model,
or the memory killer takes the run):

```
bash tools/model/setup.sh trellis               # once per container: code, venv, weights (9 GB)
~/.cache/chackmate/tv/bin/python -I tools/model/trellis_cpu.py \
    /mnt/project-files/set-remodel/tripo-inputs/<set> /mnt/project-files/set-remodel/trellis/<set> \
    [--only w-n,b-n] [--seeds 1 2 3]
```

Each piece's folder gets `input.png` (what TRELLIS saw), `model-<seed>.glb` for each seed and
`model.glb` (a copy of the first seed's: copy a better try over it). Every model runs in a
process of its own (torch keeps what a finished model used; a third piece in one process ran
out of memory). The model has the picture's front toward glTF +Z and vertex colours (pale;
only a guide to where gold is). A symmetric figure is the exception: TRELLIS can put its face
toward -Z, and `P.tripo()`'s outline fit cannot tell front from back (it keeps yaw 0), so
check the face and pass `yaw=180` where it is behind (the Light king). Judge it before
finishing: `/opt/bv/bin/python tools/model/bl.py turntable MODEL.glb OUT.jpg` (front, both
sides, back). Try other seeds when a part is missing, doubled, fused or broken; redraw the
picture when TRELLIS misreads it (a dark band taken for a hole).

**Finishing in Blender** (`sets/<set>_bl.py`, section 7's kit): `TRIPO =
'/mnt/project-files/set-remodel/trellis/<set>'` in the module, and in a piece's model:

```
P.lathe(P.fit(0.0, 0.185), [(0.045, 'gold'), (1.0, 'body')])        # the knight's plinth
ob = P.tripo(cut=0.17, turned=False, iters=2, soft=30)                # the horse above it
P.vgild(ob, palette=PALETTE[P.side])                                  # the set's stone and gold
```

`P.tripo()` stands the model on its foot at height 1, turns it to face the picture's camera and
warps it toward the cut-out's outline (section 7 has the details); `cut` keeps what stands
above that height, so sink the plinth 1 to 2 mm into it. For a horse keep the warp gentle,
`soft=30` (the warp's blur over the height; the default follows every band and ripples the
neck under the jaw) or `iters=0` (none); judge by eye, not by IoU alone. A figure whose parts
stand apart (a staff held out, a raised arm) fits its outline better with group 2's
`P.warp_outline(ob, iters=3, hmin=<the plinth seam>)` after `P.tripo()` (Pharaoh's king: 0.89
to 0.95), but it bends a thin part that sits off its place in the picture (that king's ankh
crumpled): cut such a part off and rebuild it as a rod or wire, as group 2 does. `P.vgild()` gives the
model the set's own `body` and `gold` materials: gold where TRELLIS's colours are golden on
every side (they are pale, but their hue holds) and, with `palette`, where the picture shows
gold; on warm ivory raise its `sat` (Olympian's white knight: 0.3, else its mane turns gold).
Thin gold lines the picture shows and the model painted only in part, such as a bridle, go on
as wire: `P.wire(P.lines(PALETTE[P.side], 'gold', box), 'gold', 0.004, onto='tripo', repeat=1)`.
Stone and carved wood take their weathering and grooves from TRELLIS's own colours:
`P.vshade(ob, k=2.5)` (group 5's Sarsen, Norse and Inca; not over a veined material, whose
veins drown it).

A figure of three or more materials (Pharaoh's king: ivory, gold and blue enamel) goes on with
`P.paint(ob, PALETTE[P.side])` instead of `vgild`; every name in the palette must be one of the
side's materials. Laying the picture straight onto the model does not work: the camera sees only
the front, and TRELLIS sets a figure straighter than its picture (a turned head, a staff held
out), so stripes land a band off and come out in blotches. `paint` sorts TRELLIS's own colours
into 32 groups and gives each group one material, chosen by the picture's classes on the faces
its camera sees and by how near the group's colour, matched to the picture's colour range,
comes to each material's samples (`lean`, 0.3). So a stripe keeps the model's own edges, the
back follows the front, and a face TRELLIS made golden stays ivory where the picture shows
ivory. Judge the back as well as the front; raise `lean` where the picture's classes are off,
lower it where TRELLIS's colours mislead. `vgild` still suits a piece of stone and gold.

The game skin (`blpack.py`) is a voxel remesh, which leaks through any hole in a model: the
piece reaches the game as scattered flakes, and the `--preview` atlas shows thousands of tiny
islands. `P.tripo()` closes every hole (`bl.close_holes`: `holes_fill`, then a fan for any hole
it skips, such as the slit TRELLIS's grid leaves where it cuts a wide base flat), and
`blpack.py` stops on a skin of hundreds of loose parts (`LEAK_OK=1` lets it through with a
warning). A part closed some other way can still leak: try another seed, or turn it in
Blender. The metal map is packed at full size since 2026-12-18: at half size its gold edges
fell a texel off the colour map's, and gilded pieces showed brown edges in the game (Pharaoh).
It adds about half a megabyte to an army.
Then the check (section 7: every detail present; about 0.95 for a horse's outline, 0.985 for
turned pieces), the export (`blpack.py`) and the trial pack shot on the Collection turntable and
on the board. Olympian was the first set through (2026-12-18: G5's Blender pieces and TRELLIS
knights; outlines 0.95 to 0.99).

**Before any merge**: a sheet per set, both armies: the owner's picture | the Blender model |
the game's turntable, and the owner says it matches. The 2026-12-11 merge hold stands until then.

```
TRIAL=tst<set> LOOK='{"metal":1,"baked":0,"clearcoat":0.3}' VIEWS=turn \
    node tools/model/shots.js <set> /tmp/<set>-game        # <side>-<type>-t0/t90/t180/t270.png
python3 tools/model/tripo.py sheet /mnt/project-files/set-remodel/tripo-inputs/<set> \
    /mnt/project-files/set-remodel/trellis/<set> SHEET.jpg --game /tmp/<set>-game \
    --col 'Blender=/tmp/bl-check/<set>_bl-{side}{type}.png' [--sides w]
```

A row per piece: the picture, TRELLIS's model alone where its folder has a `render-*.png`
(`--model` names that column), any `--col` (a path with `{piece}`, as `w-k`, or `{side}` and
`{type}`; `bl.py <module> OUT.jpg` leaves each piece's front in `$BL_TMP`, default
`/tmp/bl-check`), and the game's front, side and back. `tripo.py`'s `run`, `fetch`, `status`
and `balance` were for the paid Tripo service and are not used.

**The other free routes, and why not:** TRELLIS.2 (MIT, sharper) needs a GPU and runs only on
Hugging Face's shared demo, about one piece a day on a free account; TripoSG (section 5) is
softer than TRELLIS everywhere we compared.

## Sets, packs and who has them

Packs with a reference picture (ids in `/mnt/project-files/uploads/hearth/`):

| pack | sets | reference pictures |
| --- | --- | --- |
| `classic1` | `navy`, `sapphire`, `fantasy`, `opulent` | navy 1d2e35ab (board 9e5327a2), sapphire b781657f, fantasy e967ebaa, opulent bd922a12 |
| `classic2` | `pagoda`, `pharaoh`, `ocean`, `manhattan` | pagoda db8bfd70 48120445 383455ca, pharaoh 1f4e9ac8 e0d8aec1 cbb54601, ocean 4de778ec 6cbefc82 23b75d01, manhattan c3f9a4cd f389be7d 2fb43a43 |
| `glass1` | `clockwork`, `astral`, `elemental`, `neon`, `lumen` | clockwork 05344cff 2d7557d5, astral 22d85eab af439ac4 0d79e2bb, elemental c2d5507c 65938865, neon 2aaea82c, lumen be5ce42b |
| `figures2` | `dino`, `jarl`, `rune` (and the old `forest`) | dino e5e13bf3 2297d987, jarl and rune 46f45cce 9183b6fe |
| `forest1` (new) | `forest` | 1c104eea cf6d63e3 38e1c660. Recipe thread. |

Sets with no usable reference: design first (new packs, at most four sets each):

| pack | sets | note |
| --- | --- | --- |
| `figures3` | `elves`, `sunshadow`, `galactic` | franchise-inspired: original designs only. The owner's pictures (168b739a 78b7220f, a1778643, 12eb6d90) are mood, never copied |
| `world1` | `olympian`, `imperial`, `sounion` | |
| `world2` | `harappa`, `inca`, `sarsen`, `norse` | |
| `royal1` | `regency`, `staunton`, `tsarina`, `falcon` | |
| `jewel1` | `crystal`, `celestial`, `peacock` | |
| `india2` | `army` | Royal Army: TRELLIS figures finished in Blender (`sets/army_bl.py`), owner OK 2026-12-18 |
| `maharaja1` `astro1` `robots1` `murano1` | one set each | `sets/<set>_bl.py` (2026-12-18 close-out) |
| `craft1` | `dynasty`, `murano`, `robots`, `astro` | |

## Things that went wrong before

- Hugging Face downloads stall unless `HF_HUB_DISABLE_XET=1` is set. `download.pytorch.org`
  is blocked; PyPI works.
- "No space left on device": `df` shows the session's own allowance. Delete pip caches, old
  venvs and models you no longer need; deletes work even when writes fail.
- `transformers` 5 refuses torch 2.5: keep the pins in `setup.sh`.
- A picture of a piece standing behind pawns has no foot: `kit.compose()` sets the visible
  figure on a plinth cut from another piece. Hero pictures end the need for it once made.
- Segment Anything can swallow a same-coloured neighbour or drop a thin staff. Look at the
  cut-out sheet every time.
- SDXL at strength 0.6 on a rough cut-out invents things. Clean the cut-out first.
- A "not this" point for Segment Anything that sits on the piece itself cuts a hole there:
  Forest's white mage lost her face to one. Put such points on the neighbour, well clear.
- A box that is a little too small clips tails, crowns and plinth edges without a word. Cut
  wide and let the points do the work; take a plinth whole, as the disc it is.
- The game shows each army from both sides (your own from behind), and a carved piece's back
  shows the front picture through, so both players see faces. Pieces face the opponent: the
  front is game +z, Blender -y.
