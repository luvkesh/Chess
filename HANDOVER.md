# Chackmate handover

Written 18 December 2026, when the owner moved further development to another AI coding tool.
It collects what the code alone does not tell you: the owner's standing rules, the state of every
piece of work, how things get built and deployed, and what went wrong before. Read it once in full
before changing anything, then keep it up to date as the project's memory.

The repo's own READMEs stay the source for *how the code works*:
`README.md`, `apps/web-prototype/README.md`, `apps/website/README.md`,
`apps/web-prototype/tools/model/README.md` (the 3D set pipeline, the longest and most important),
`apps/web-prototype/tools/room/README.md` (how a finished room is made),
`packages/style/README.md`, `services/realtime/README.md`, `deploy/README.md`, `apps/unity/README.md`.

Reference pictures (mock-ups, character sheets, set designs and photos) are **not** in the repo.
They ship separately as `chackmate-references.zip`; section 11 lists what is in it.

---

## 1. What Chackmate is

A premium 3D chess game for every age, by **Chacklate LLP** (Mumbai, India). The coach is
**Rooky**, a fun-loving 3D horse (chestnut coat, white blaze, golden mane, big grin, ruby scarf).
The player travels through nine eras (Egypt, Greece, Rome, Mughal India, Ming China, Venice,
Paris, Russia, New York), beats each era's champion to stamp a passport and win that era's set.
About 49 collectible piece sets, boards and rooms; lessons, 13 skill trainers, puzzles,
mini-games, variants (Chaturanga, Chess960, King of the Hill, Three-check, Xiangqi),
a Progress page, the Club, and online play with friends and strangers.

Brand facts: soft currency "Choco Coins"; Russia's set is "Tsarina's Treasure"; logo is a gold
knight crest on a plum disc; hero headline "Chess, through the ages."; the owner's other brands
are Aertrip (travel), Nibbland and Jong Club (a mahjong game that is the visual benchmark).
Contact addresses used on the site: bite@chacklate.com (general), support@chacklate.com,
legal@chacklate.com. Instagram @chacklate and @Chackmate.

## 2. Where things live

| What | Where |
| --- | --- |
| Code | this repo, `main` branch. Monorepo: see `README.md` |
| Web game (single HTML file) | `apps/web-prototype` → `dist/chackmate.html` (committed; CI fails if stale) |
| Story website | `apps/website` → `index.html` (committed; CI fails if stale) |
| Shared style guide | `packages/style`: tokens (light and dark looks), components, the game's UI kit `kit.css`, i18n rules, utilities, and `guide/` (a page that draws every part in both looks) |
| Engine, coach, puzzles | `packages/chess-core` (in-house engine, no Stockfish, no licence needed) |
| Content (lessons, puzzles, catalog, translations, voice lines) | `packages/content` |
| Game server (accounts, ratings, store) | `services/game-server` (built and tested, **not deployed**) |
| Online play relay | `services/realtime` (Cloudflare Worker + Durable Object per room) |
| Unity native clients | `apps/unity` (starter only: C# rules + online client, never opened in the editor) |
| 3D set pipeline | `apps/web-prototype/tools/model` (Blender `bl.py`, TRELLIS and TripoSG runners, packer) |
| Finished rooms | `apps/web-prototype/tools/room` (its README is the guide), packs `meshes/room-<id>.bin`, loader `src/rooms3d.js` |
| Captures, wins, trails | `apps/web-prototype/src/fx3d.js` (the kit), `elements3d.js`, `wins3d.js`, `trails3d.js`, `break3d.js`; tools and guide in `apps/web-prototype/tools/fx` |
| Mesh packs | `apps/web-prototype/meshes/<pack>.bin` (older ones `.txt`) |
| Voice recording | `tools/voice`, `apps/website/tools/record-guide.py` (Kokoro-82M, offline) |

**Public sites (Cloudflare Pages, static, direct upload, no Git integration):**

- Game: `chackmate.chacklate.com` (Pages project `chackmate`, branch `prod`) and
  `beta-chackmate.chacklate.com` (project `chackmate-beta`, branch `beta`). The owner wants
  **both updated together**.
- Story website: `chacklate.com/chackmate/` and `beta.chacklate.com/chackmate/`. Since 24 Dec it is
  served by its own Workers, `chackmate-story` (routes `chacklate.com/chackmate*`,
  `www.chacklate.com/chackmate*`) and `chackmate-story-beta` (`beta.chacklate.com/chackmate*`), which
  run in front of the Chacklate main site (Pages projects `chacklate` / `chacklate-beta`, which also
  serve the Nibbland and Jong Club pages). Publish with `apps/website/deploy/stage.py` (steps in its
  docstring): beta first, then `deploy/check.py` (compares every file with the staged copy, from any
  computer), then prod and the same check. Never redeploy the main site itself: its builder
  (`assemble.py`) is in no repo and a direct upload replaces every file of a Pages project. Files the
  Workers lack fall through to the main site, which still holds an older copy under /chackmate/.
- Online relay: `wss://chackmate-rt.luvkesh.workers.dev` (`DEFAULT_URL` in `src/wsroom.js`; only
  https pages use it). In the Claude-hosted preview, online play used the artifact "room"
  capability instead (`src/relay.js`); on the public site it uses the Worker.

**Claude-only previews (will not carry over):** the game and website were also published as
claude.ai artifacts with hard limits (256 MB and 511 files a version, 16 MB website page). Those
limits shaped some code (packs served as `.wasm`, the game's voice as base64 `bundle/*.txt` parts,
the website's voices as raw `audio/*/part-*.wasm` parts, and `build.py --preview D --max-mib 256`,
which would pass 256 MB and so gives the sets that only the Collect showroom draws lighter textures;
since the seventeen finished rooms that is not enough, so some languages' piece pitches stay out and
the device's voice reads them there; every room and every recording is in the story site's copy). On
Cloudflare Pages the limits are 20,000 files and 25 MiB a file. Since 25 Dec `encode.js` cuts any
voice pack over 25 MiB (priya, dev, nicole) into files of whole clips, `voice/<id>.p1.mp3`, `.p2` ...,
listed as `parts` in `voice/index.json`, so every pack deploys with the site. (Before that those three
were served from the R2 bucket `chackmate-voices` through `tools/voice/r2-upload.py`, which needed the
owner's R2 keys after every re-recording; the script stays for that bucket.) The last game preview (18 Dec) holds the packs of the 20 web
sets plus Royal Army (`india2`): the other `KEEP` packs did not fit in its 256 MB, so those sets
show their coded pieces there only. The public site has no such limit and gets every pack.

**Accounts and secrets.** Cloudflare (Pages + Workers) is the owner's account; Wrangler is logged
in on the owner's Mac. Unity Cloud project "Chess", id `b6fd69f8-9193-4b5b-9026-204352ecf4d4`.
Never commit keys. The owner once shared a Tripo API key; it must never be stored in the repo, in
notes or in logs, and Tripo is now switched off (section 7).

**Deferred until after beta (owner's decision):** domain for the game server, server hosting,
payment and email providers, app-store accounts, Unity licence, art/voice vendors, final prices.
The privacy page leaves provider names blank until then.

## 3. Building, testing, merging

Needs Node 22.5+ and Python 3. No npm install for the main apps.

```sh
python3 apps/web-prototype/build.py        # game → dist/chackmate.html (+ dist/meshes)
python3 apps/website/build.py              # website → index.html
python3 apps/website/build.py --preview D  # stand-alone website copy for hosting
```

CI (`.github/workflows/ci.yml`) runs engine, coach, mentor, content, style-guide, relay, progress,
voice, guide, tale, pitch, tips, looks, i18n, club, mini-game, rules and sound tests, a stale-dist
check for both builds, the server tests, Docker and Unity core. Most important CI rules:

- **Rebuild and commit `dist/` and `apps/website/index.html`** after changing `src/`, `packages/`
  or a mesh pack. A PR that adds or changes a pack runs the game build, then the website build
  (the website reads `CHACKLATE_PACKS`/`CHACKLATE_OFF` from the built game), and commits both.
- **Every new string in all 10 languages** (section 5).
- **One style guide**: no styles in `shell.html`/page templates, no fixed `style=""`, a token is
  defined once, no colour written out in the game's stylesheets (only `tokens.css` holds colours),
  every themed token has a light and a dark value, no byte-identical duplicate files, no rule
  that finds a picture by its neighbours (`img + img`, `img:nth-child()`: a moving portrait puts a
  canvas beside its picture, so place each by its own class), and `.lbl` only on headings (a
  button's words are `.btn-lbl`; the heading rule once leaked into the game's action bar)
  (`packages/style/test/style.test.js`).
- **Voice clips must match their text**: changing a guide line, coach line or translation means
  re-recording it, or `voice.test.js`/`guide.test.js` fail.

Playwright audits (run after a build; the layout sweep is also the "Layout gate" GitHub check,
`.github/workflows/layout.yml`, on every pull request that changes the built page, in both looks
with moving and still portraits): `tools/layout-sweep.js` (every screen at 36
sizes × 10 languages: overlap, clipped text, sideways scroll, an icon off its words' middle line,
uneven gaps in a row, a small icon, a control's content off centre, a picture over words, a cut
face), `tools/puzzle-flow.js`, `tools/button-contrast.js`, `test/online.e2e.js`. Run the sweep and
the contrast check in both looks (`--scheme=light`). **Before every merge or release** run
`node apps/web-prototype/tools/layout-sweep.js --sizes=core,between --gate` in both looks: it
mounts the moving portraits as a real device does (`window.__liveLayout`, no WebGL needed; a sweep
with still faces missed the Play vs AI faces covering their title) and exits 1 on any finding of
the kinds a player sees. The style guide page: `python3 packages/style/guide/build.py` writes
`packages/style/guide/dist/style-guide.html` (not committed).

**Merging (owner's standing approval):** PRs merge on their own once CI is green. The owner
reviews the finished version. Exception: a chess-set PR merges only after the owner has seen a
picture | model | in-game sheet and said yes. On 18 Dec the owner closed the Claude work with
"complete all the chess pieces on best effort basis. Rest - Astra will take care" and "so close
everything and submit", so that day's last set PRs merged on those words. The sheet rule stands
for any later change to a set.

## 4. The owner's standing rules

These were each said, often several times. Treat them as requirements.

**Look and feel**
- Premium, **never casino**. Jong Club is the benchmark for polish.
- Fonts: **Cinzel** for short display words and numbers; **Cormorant Garamond 600** for longer
  headings; Jost for body. Not all caps everywhere.
- A single gold rule under headings. **No diamond ornaments.**
- **Icons**: feature, lesson and hero icons are **3D illustrative colourful renders**, never flat
  line icons, glyphs or emoji. Small UI controls may stay drawn SVG. Website hero icons are cut
  from the owner's own mock-ups (`apps/website/tools/icon-cuts.json`).
- Short copy. No repeated items in any showcase. Consistent 18 px spacing rhythm. Arrows never
  overlap text.
- **One style guide** for game and website: one definition of each element, one copy of each
  icon or picture, CSS in the shared stylesheets, not in-page or inline. The owner picked the
  website's look for the gold button, gold lettering, card corners (22 px), small grey text and
  outline buttons everywhere; only the page background differs (game `#0d0806`, site `#120c0a`).
- **Light and dark** (owner's ask of 25 Dec 2026: "Enhance the game's menus and UI UX significantly
  in both light and dark mode entirely. Also it should all come from a CSS Styled guide. The same
  should be used from onboarding onwards."). The game has two looks, set on `<html data-scheme>`
  from Settings, Look (Light, Dark, Match device; new players match the device, older saves stay
  dark) and asked once at first launch, before the placement offer. Every colour is a token in
  `packages/style/tokens.css` with a value for each look; shared parts live in `kit.css` and the
  screens' stylesheets only place them. The website stays dark and loads only tokens and
  components.
- Showcase demos use the **real renderer or real in-game clips**, never flat mock-ups.
- Respect `prefers-reduced-motion`.
- **Before every release, check desktop, iPad and a 390 px phone** for overlap, clipped text and
  sideways scroll.
- **Performance**: the owner saw heavy lag even on high-end devices (Nov 2026). Watch the frame
  rate on every scene change; check low-end Android and web load time.

**Matching references (said four times)**
- When the owner gives a reference picture or mock-up, match it to about **99%**, never settle at
  95%. Keep comparing side by side and revising.
- Pieces or characters built from simple shapes in code were rejected ("kiddish and similar",
  hunched kings, ugly queens). Use real 3D tools.
- **No balloon pieces** (standing rule for every set): no puffy, inflated, soft-relief pieces
  (picture cut-outs blown up into 2.5D). Every piece is a true 3D shape that looks exactly like its
  inspiration. "Every piece should look like a royal piece of art": natural scratches, shiny
  gems, intricate patterns, real materials (matte or polished stone, marble, ceramic, metal, gold,
  wood, lacquer), symmetrical where the real object is.
- Sets with no reference: show the owner design pictures to choose from first.
- **Third-party IP**: the sets inspired by Warcraft, Mario and Star Wars ("Orcs and Elves",
  "Sun Kingdom and Shadow Legion", "Galactic Blue and Red") stay **original designs in that mood**:
  no franchise names, logos, characters or signature props. Their pictures are mood only.
- Licences: Hunyuan3D is refused (its licence excludes the EU, UK and South Korea). TripoSR,
  TripoSG and TRELLIS (MIT) are fine. Check a tool's licence before using it.

**Rooky and voices**
- The coach is just "Rooky". Voice: about 30, sweet, excited, fun, not serious. The approved
  English voice is the Kokoro blend `am_puck,am_liam` at speed 1.05 ("Toby"). Keep it constant.
- Rooky's move comments are natural sentences, **never notation**. Rooky **never says prices**.
- No "Shh"/hush openers; any hush is a soft whisper, never voiced.
- Pronounce "Machu Picchu", "Mohenjo-daro", "Sounion", "Xiangqi", "Chaturanga" correctly
  (`tools/voice/say.py`).
- Subtitles optional, off by default. Heart and George are alternate coach voices (no faces).
- Character voices go from kiddish to adult as the opponents grow (up to the dragon).
- Recorded voices exist for en, hi, es, fr, pt, zh (French Rooky = the clearer French + Rooky blend
  the owner picked). ar, bn, ru, ur use the device's speech voice.
- Website audio tour: one control bottom right, exactly like Jong Club's; every section has Rooky
  commentary. The game has the same panel.

**Sound and effects**
- Piece sounds are natural, ASMR-like, with true weight and material. No sound packs: the sound
  follows the set's and board's material.
- Capture and winning effects are dramatic and distinct per pack; fire and lightning are the
  benchmark. No dimming overlay on effect previews.
- A move and its capture are ONE continuous sequence, sized to the piece taken: it takes the hit on its
  own square and breaks, burns or melts before the winner steps there. A win is the same idea at room
  size. Flashes at most twice a second; a calm look for players who ask for less motion. Trails are
  subtle, but never hard to see. How they are made and checked: `apps/web-prototype/tools/fx/README.md`.
- Three cameras in a game: Player, Room view (low, across the board) and Top. In the Room view golden
  pearls mark the squares the piece in hand may go to.
- In-room billboard ads are crisp, undistorted and well designed.

**Audience, money and data**
- **All ages** (changed 17 Nov 2026 from children-first): "The game should not be so locked
  up... Only grown-ups are expected to make payments. It's not our role to prevent payments from
  kids." Real-money steps still sit behind a simple grown-up check.
- Nothing bought changes gameplay or rating.
- No chat with strangers: made-up names and six preset reactions only. Every online game is timed,
  **10 minutes a side at most**.
- Children's progress data stays on the device (the Progress page compares with the animal
  friends, not other players). Location is optional, only the city is kept.
- Website: no cookies; it keeps Cloudflare's cookieless Web Analytics, and the footer says
  "Made in India · No cookies." The privacy page names Cloudflare.
- Leave out anything with nothing real behind it, and say so.
- The owner reviews legal texts themself; there is no lawyer step.

**Languages**
- All 10: en, zh (Simplified), hi, es, fr, ar, bn, pt, ru, ur. ar and ur are right-to-left.
- Nothing may stay English after switching language: UI, lessons, stories, rules, Rooky's lines,
  narration. Names (Rooky, the animals, Chackmate, set/board/room names) stay as they are.
- The game addresses the player with *aap* in Hindi; the website uses *tum*.
- Hindi piece words: Raja, Rani/Wazir, Haathi, Oont, Ghoda, Pyada; Shah, Shah-maat.
- Hindi was reviewed; the other eight are machine translations marked "check".

**Process**
- New downloads and tools need the owner's OK, naming the tool.
- Spend nothing on paid services without the owner's word for that use.
- When the owner sends screenshots, look at them before acting: they sometimes say "characters"
  when they mean chess pieces.

## 5. Translations in practice

- UI strings: `t('area.key')` in code, rows `{en, hi, ...}` in `packages/content/i18n/<area>.json`.
- Longer content: `packages/content/i18n/text/<lang>.json`, keyed by the English.
  `node apps/web-prototype/tools/i18n-text.js <lang>` lists gaps.
- Website: `apps/website/i18n/<lang>.json`; `python3 apps/website/build.py --missing <lang>`.
- `READY` in `src/i18n.js` and `apps/website/build.py` controls which languages are offered.

## 6. Recording voices

Kokoro-82M (Apache-2.0), offline, CPU. Recipe that worked: `pip install kokoro==0.9.4 soundfile`
in Python 3.12, `misaki[zh]` for Chinese, the spaCy `en_core_web_sm` wheel, `HF_HUB_OFFLINE=1`
with the model cache. `tools/voice/pauses.py` adds the pauses (comma 0.14 s, stop 0.4 s, eased
room tone, no hard cuts). Recorders: `tools/voice/record.py` (lesson voices),
`record-guide.py`, `record-tales.py`, `record-words.py`, `record-rooky.py` (Rooky's lines in all
42 English coach voices), `record-lang.py` + `lang-lines.js` (other languages, speakers in
`tools/voice/langs.json`), `apps/website/tools/record-guide.py`. They resume where they stopped.
After `encode.js`, run `tools/voice/r2-upload.py` if any pack is over 25 MiB (see section 2).
Long runs take hours on 4 CPUs.

## 7. The 3D chess sets: the hardest open problem

This is where most of the effort went and where the owner is least satisfied.

**History of methods (all rejected or not good enough so far):**
1. Pieces shaped in code (lathe profiles, `src/kit3d.js`, `src/pieces3d.js`): "kiddish and similar".
2. Picture-on-shape relief packs from the owner's reference photos (Nov 2026): read as balloons.
3. True 3D with **TripoSG** (MIT, free, image to mesh, `tools/model/sculpt.py`): real 3D but soft
   and dark; owner called the live ones "badly crafted clay" (12 Dec).
4. **Blender modelling** in code (`tools/model/bl.py`, lathe of the fitted outline, gold bands,
   cut gems, TripoSG for knights and figures): Olympian got "close, keep refining", Maharaja
   "20% close", knights "horrendous". README section 7.
5. **Tripo (paid) + Blender finish** (`tools/model/tripo.py`, README section 8): ordered by the
   owner 12–17 Dec, runner built and proven on stand-ins, but **never run**: the API balance was $0.
6. On 18 Dec the owner said: **"I don't want to use Tripo. Can you give me a free alternative?"**
   Tripo is OFF; spend nothing (the key was deleted, nothing was ever spent). The owner then wrote
   **"OK TRELLIS"** (Microsoft TRELLIS and TRELLIS.2, MIT, free). **TRELLIS runs on the
   containers' CPU** (`tools/model/trellis_cpu.py`, set up with `setup.sh trellis`): about 2.5
   to 5 minutes and up to 13 GB of memory a piece (one at a time, nothing beside it), no GPU,
   no account, nothing to pay. Trial on
   Olympian: TRELLIS beats TripoSG (real flutes, a crisper crown, a knight with ears, eye,
   braided mane and bridle) but its surfaces are rough (flutes like bark) and its crowns and
   sashes messy. So the free method works **per part**: Blender (`bl.py`) for turned and
   geometric parts (kings, queens, bishops, rooks, pawns, plinths) and TRELLIS for sculpted parts
   (knights, figures, animals) set on a lathed plinth, gold read from its vertex colours
   (`Piece.vgild`). README section 8 has the recipe. TRELLIS.2 is CUDA-only: it would need
   Hugging Face's free ZeroGPU demo and the owner's free Hugging Face token (as an environment
   secret, never in chat; about one piece a day), so it is optional and unused. TripoSG
   (`tools/model/tsg.py`) stays as a fallback. `tripo.py sheet` still makes the owner's
   comparison sheet; `tripo.py`'s run commands are Tripo-only and unused.
7. **Where the free method ended (18 Dec, PR #293, all on `main`):** `trellis_cpu.py` runs each
   picture in a process of its own (a second model in one process ran out of memory).
   `bl.py` gained `Piece.tripo` (stands a TRELLIS model on a lathed plinth: turned to the
   picture by outline fit, bands warped to the picture, holes closed), `Piece.paint` (three or
   more materials on a generated figure: its own colours in 32 groups, each group named by the
   picture's colour classes and the set's palette), `Piece.vgild` (gold from the model's vertex
   colours), `Piece.vshade` (stone or wood shaded by the model's own light and dark) and
   `Piece.warp_outline` (bends a generated figure onto the picture's outline; rebuild thin
   staffs and swords as rods afterwards, it bends them). `blpack.py` stops on leaky skins (a
   mesh in hundreds of loose bits shows as flakes in the game), keeps the metal map at full
   size (half size gave gold brown edges), takes heights per side (`HEIGHTS = {'w': {...},
   'b': {...}}`) and packs see-through parts as a `glass` slot the game draws with
   transmission (`GLASS = True` in the module). Every set thread finished its sets with this on
   18 Dec, best effort; the table below says what shipped.

**What a good result needs (lessons):** clean, sharp, front-facing, symmetrical hero pictures
first (one per piece, 12 per set); a mesh with crisp turned bodies (lathe) under generated
crowns/figures/knights; real materials (metal gold, glossy stone, gems as opaque glossy, not
glass); then the owner sees picture | model | in-game turntable before anything merges.
The owner's 18 Dec note on the latest Group 7 design pictures: "not super finished like
jewellery, some pieces not even symmetrical". Fix used: mirror each picture's left half about
the piece's axis (not knights), then img2img with a Fabergé-jewellery prompt.

**Rules for packs:** one pack per set (`meshes/<pack>.bin`); every piece fits its square;
height order king > queen > rest (game heights about k 1.62–1.7, q 1.43–1.5, b 1.24–1.32,
n 1.06–1.15, r 0.97–1.0, p 0.72–0.78); pieces face the opponent (game +z). Packs stay
full detail (~7 MB each). Only **20 sets get true 3D on the web** (`WEB` in `build.py`):
regency, staunton, pharaoh, olympian, imperial, maharaja, dynasty, murano, ruby-pearl, tsarina,
manhattan, sarsen, marble, norse, robots, harappa, inca, sunshadow, cocoa-gilt, forest. Others
show coded pieces on the web; the future app gets every set. `KEEP` lists older live packs.

**Sets by group and state at handover:**

| Group | Sets | State |
| --- | --- | --- |
| Forest | forest | True 3D (TripoSG), live since PR #232 |
| G1 | navy, sapphire, fantasy, opulent | Finished 18 Dec in PR #298 (all checks green; at close-out it waited on the owner's Merge tap: merge main into it, rebuild both pages, then merge), each set in its own pack (`navy`, `sapphire`, `opulent`, `fantasy`; `classic1` retired): Navy, Sapphire and Opulent with Blender bodies and TRELLIS knights painted from the hero pictures (`sets/g1paint.py`); Fantasy with TRELLIS carvings on lathed plinths and Blender rooks (TRELLIS ran out of memory on the wide rook). Outlines .91–.98 turned, .90–.94 knights. Gaps: Fantasy's dark army reads a little glassy; Sapphire and Opulent knight bases lack the picture's scrollwork; Opulent's crowns are flame points, not its open arched crown. Only Navy is on the web (`KEEP`). The older draft PR #265 (a TripoSG Sapphire) is superseded by #298 |
| G2 | pagoda, pharaoh, ocean, manhattan (packs pharaoh1, manhattan1, pagoda1, ocean1) | Free method, all 48 pieces shipped best effort 18 Dec (PR #294, outline IoU .89–.98). Known limits: soft figure faces, rough figure backs, patchy gold on the white Pharaoh, no pearl sheen on Ocean's white army, a green face on the white Manhattan king. Ocean and Pagoda are not in the web 20 |
| G3 | astral, elemental (Fire and Ice), lumen (Light and Void), clockwork, neon (packs clockwork1, astral1, neon1, elemental1, lumen1; glass1 retired) | All five shipped best effort 18 Dec (PR #301), none in the web 20 (`KEEP` carries them). Clockwork is the closest match; Light and Void has Blender rook and pawns with TRELLIS figures; Astral's white army looks darker in the game; Neon is the weakest (its cyan army reads milky, not clear glass). Some skins packed with `LEAK_OK=1` (flakes inside the body: clockwork br/bp, elemental wk/wq, lumen wr/bk, neon bk). Next step: the `glass` slot for the Neon, Astral and ice armies (`_vc.finish` makes one material a piece, so glass faces need their own slot) |
| G4 | dino, jarl, rune (figures2), elves, sunshadow, galactic (figures3) | Sun Kingdom and Shadow Legion (pack `sunshadow2`, web) and Dino (`dino2`, app only) shipped 18 Dec (PR #295): every piece a TRELLIS figure on a lathed plinth, painted in Blender from the approved design pictures, outline match .88–.96. Limits: TRELLIS softens faces, gems and small carvings; painted edges rough in places; sunshadow w-b, w-p, b-b packed with `LEAK_OK`. Jarl, Rune, Elves and Galactic keep their older packs; the owner's redraw request for the franchise-mood sets (closer to their pictures, still original) is open |
| G5 | olympian, imperial, sounion, harappa, inca, sarsen, norse | Shipped 18 Dec (PR #305), meshLook `{metal: 1, baked: 0}`: Olympian (Blender kit for turned pieces, TRELLIS horses on turned plinths); Imperial (Blender kit, TRELLIS horses; rook niches plain, dark horse head a little gold); Sounion, app only (TRELLIS statues, Blender Doric column rook; the column's gold band has no pattern, patchy gold on horse and hoplite); Harappa (TRELLIS figures, horses and seal pillar, Blender rook and pawn; buff clay reads yellow in the game light, the dark king uses the light king's shape); Sarsen (all TRELLIS, shaded from its own colours; bluestone a bit too black, the dark rook uses the light rook's shape); Norse (TRELLIS carvings, Blender toadstool pawns; pawn caps plainer than the picture); Inca (TRELLIS masonry, gold and turquoise; sun and moon thin side-on) |
| G6 | regency, staunton, tsarina, falcon, crystal, celestial, peacock | Regency Gilt (`regency2`), Classic Staunton (`staunton2`) and Tsarina's Treasure (`tsarina2`) shipped 18 Dec (PR #297, supersedes #270): Blender turned parts, TRELLIS knights, figures and carved crowns. Falcon, Crystal, Celestial and Peacock have modules (`sets/<set>_bl.py`) but no pack yet: run `blpack.py` next; their TRELLIS models are in the project files, not the repo. Gaps: Peacock's dark stained-glass patterns missing and its queen weak; Celestial's enamel only partly there; Falcon's dark bodies plain; Falcon dark bishop's picture cut off at the top; Crystal white bishop's picture has gaps |
| G7 | army, maharaja, chaturanga, dynasty, murano, robots, astro | Shipped 18 Dec (PR #299): The Royal Army (`india2`, owner approved its sheet; every figure TRELLIS, finished in Blender), Maharaja's Jade (`maharaja1`, owner approved; turned marble and jade, gold rope feet, TRELLIS knights in profile), Space Explorers (`astro1`, app only, owner approved design C). Best effort: Robot Squad (`robots1`, design B2, model not separately approved; knights from side-view redraws) and Murano Glass (`murano1`, design A3 approved, model not; glass-slot bodies read more porcelain than glass, the dark king leans purple). Not done: Ming Porcelain (`dynasty`: the owner asked for design changes and never sent the note) and Chaturanga (hidden, never redesigned). Modules `sets/{army,maharaja,astro,robots,murano}_bl.py` and `sets/_figset.py` |
| Colour sets | ruby-pearl, marble, cocoa-gilt, jade-onyx, gold-silver, ruby-chocolate, milk-dark, caramel-cream | Cocoa & Gilt modelled from its design C (Vienna 1900: crisp turned cocoa bodies, metal gilt crowns, TripoSG knight head; `sets/cocoagilt_c.py`, pack `cocoagilt1`) and shipped 18 Dec on the owner's close-out (PR #303). The other seven keep their coded pieces: the owner never picked between designs A, B and C (the sets lead advised C for seven, A for Ruby Chocolate). Their C drawings are in `chackmate-colour-sets.zip` (section 11); Ruby & Pearl C and Marble C were modelled once but lost with a cloud machine before they were committed |

Design sheets, picks and per-piece input pictures for all of these are in the reference zip.

**Tools in `tools/model`:** `bl.py` (Blender kit: `Piece.lathe/figure/tripo/paint/vgild/vshade/warp_outline`,
check by outline IoU against the cut-out, target ≥ .985), `blpack.py` (Blender → game pack),
`turn.py` + `peek.py` (crisp turned, squared and faceted pieces drawn from a picture's outline,
README section 6, worked example `sets/cocoagilt_c.py`), `tsg.py` and
`sculpt.py` (TripoSG), `trellis_cpu.py` (TRELLIS on the CPU, the free method),
`tripo.py` (paid API runner, now off; its `sheet` command is still used), `pack.py` (pack format, `tobin`),
`shots.js` (in-game shots and turntables), `sheet.py`, `hero.py`/`sam.py`/`remask.py` (cut-outs
with Segment Anything), `setup.sh` (pins). Blender runs as `pip install bpy` (5.3, Python 3.13)
on CPU; render one piece per process (several at once ran out of memory on 15 GB).

### Rooms (since 24 Dec 2026)

On 24 Dec the owner asked to "significantly upscale all rooms, areas and visuals in the game". The way
chosen: a room is modelled in Blender and code, its light is worked out ahead of time by our own path
tracer, and the game fetches it as one pack (`tools/room/README.md`: steps, formats, limits, traps).
Seventeen rooms are finished this way: the Grand Cocoa Salon, the nine rooms of the Journey (Giza, Athens,
Rome, the Taj Mahal, Ming China, Venice, Paris, the Winter Palace, Times Square) and the seven rooms a new
player meets first (Midnight Library, Stonehenge, Marble Hall, Norse Fireside, Tokyo Sky Garden,
Mohenjo-daro, Machu Picchu). The other 31 are still the coded rooms of `world3d.js`, and the owner
decides whether and in which order they follow.
Every finished room keeps within 150,000 triangles and 60 meshes in view, 45 MB on the graphics card
and 6 MB to fetch (`test/looks.test.js`), and its board reads at 3 to 1 or better from the seat
(`tools/room/check.js`). The owner sees pictures of a room before it goes live. The website shows the
same finished rooms (its Worlds chapter and the Collect showroom load the same packs), so a new one
also needs its website pictures: `shoot.js <era>` for an era's room and `shoot.js items room.<id>.v1`,
then `to-webp.py`, and for an era's room its film stills (`tools/film`, The film in the README there) and its
landmark's place in the Worlds chapter (`LANDMARK` in `apps/website/src/index.html`), so the title never covers it.

## 8. Characters

18 animals (`packages/content/campaign.json`): Rooky (horse, coach); opponents bunny, beaver,
squirrel, tortoise, raccoon, giraffe, raven, dragon; era champions cat, owl, wolf, elephant,
panda, lion, rooster, bear, eagle (named Skye). Portraits are cut from the owner's 18 reference
sheets (`tools/characters/from-refs.py` → `src/art/avatar-<animal>.webp`) and animated in WebGL
by `src/live.js` (breathing, sway, blink, Rooky talks). The owner approved this ("looks great").
Code-sculpted 3D characters were rejected (all looked the same, "old school and goofy", thin
necks); do not go back to them. The website seats the sheets' full figures at its tables (`tools/cut-figure.py`
there); the game does not use them so far. The owner
wants characters "like AAA games", cute and modern, each with its own face, clearly distinct.

## 9. The website

Built to the owner's 16 Nov brief (19 images in the reference zip, `website-mockups/brief-*`),
which superseded the earlier 12 mock-ups. Story order: Prologue hero, I Meet Rooky (Learn),
II Training and Puzzles, III Progress, IV Friends, V Worlds/Ages, VI Collection/Effects/Rewards,
VII Pricing, Epilogue. Header: LEARN · TRAIN · PROGRESS · FRIENDS · WORLDS/AGES · COLLECT ·
PRICING · ABOUT. The page drives a live 3D table with the game's own renderer. "No internet
required" was removed on request. CSS lives in `apps/website/src/site.css`. Phone rules from the
owner's iPhone review are in `apps/website/README.md` and the code comments. When a set's look
changes, re-shoot its website pictures (`tools/shoot.js`, `shoot-tabs.js`, `record-fx.js`).
A board picture draws its suite's king and knight and a place picture eight of its pieces, so
shoot `items pieces.<set>.v1,board.<board>.v1,room.<room>.v1` together (the suite is in
`src/suites3d.js`), plus `shoot.js <era>` for an era set, then `tools/to-webp.py` and both builds.
A set outside the web list (`CHACKLATE_OFF`) is shot with its coded pieces, as the site shows it.
The film stills (`tools/film`) follow their rooms, sets and boards too, and the starting set and board are
also in `shoot.js salon,ranks`, `shoot-puzzles.js` and the details chapter's still (the README there lists every tool).
On 1 Jan 2027 the owner asked for a site that is "a lot more attractive. Gotta have it types": since then every
chapter opens on a place, in full view and before its cards. The first screen passes through nine ages in a ring of
light, Rooky sits across the live board, the friend a visitor picks sits across the board in Paris, and the
pictures are stills of the game's own rooms taken with a film camera (`tools/film`), never painted or generated ones.
The playable tables zoom (the − / + pill, the wheel over the board, a pinch). The puzzle also has
a full screen button in that pill (`Full` in `src/index.html`): its card, board space and Rooky's
bar move into a layer over the table, which takes the whole screen, and move back on Esc.
Also open: the owner was asked whether Section II should use the mock-up's chestnut Rooky
instead of the "Trainer" Rooky; no answer yet.

## 10. Open work at handover

Progression (owner's ask of 25 Dec 2026, "more exciting, challenging... more fun"): the plan has three
waves, all merged on 25 Dec (PRs #322-#324). Wave 1: the level road runs 1 to 50 with one world every
two levels and something new at every level, chess ranks (Pawn I ... King III, Grandmaster, gold stars
past 50) with 3D emblems, a Choco Coin gift at each level, the next prize on the Home rank card and after
each game, and level-up with pictures. Saves from before keep every item their level had opened
(`ROAD_V1` and `state.kept` in `progress.js`). Wave 2: three stars per animal friend and era champion
(win; no undo or hint; 30 moves or fewer), a Golden Rematch with a trophy once a champion has all three,
and a silk-cloth reveal of each new world on level-up. Wave 3: a weekly chest (every daily mission done on
5 days of a week), a streak road at 3/7/14/30/60/100 days with a four-week calendar in the missions
window, bronze/silver/gold badges and six secret badges. Season 2 "Nile Nights" (15 Jan to 15 Mar 2027,
17 items, trail styles ripple/scarab/starlit/lotus) is in the catalog with Rooky's pitches in every
recorded language and coach voice. All of it has been on the public site since 25 Dec.

Where things stood when the Claude work closed on 18 Dec ("complete all the chess pieces on
best effort basis... so close everything and submit"):
- Sets (section 7): every group finished best effort with the free method; the table in
  section 7 lists what shipped and the known limits of each. None of it is yet at the owner's
  bar (the reference picture, about 99%): the next step for any set is the owner's look at
  picture | model | in-game, then refinement.
- The public game (`chackmate.chacklate.com` and beta) and the story website were last deployed on
  25 Dec from `main` 34737350 (look id 4f08ae60c822) with the Salon and the nine Journey rooms finished.
  They do not update themselves: deploy again from the owner's Mac as below after later merges (the page's
  `CHACKLATE_LOOK_ID` against the one in `dist/chackmate.html` tells whether that has happened).
- Owner to pick designs for the seven unshipped colour sets (A, B or C); Ming Porcelain waits on
  the owner's note on its design changes.
- Rooky's voiced website line for Cocoa & Gilt (`item-sets-cocoa-gilt` in `apps/website/guide.json`,
  recorded in six languages) still describes truffles and paper cups: re-record it when the
  website is next updated (the card picture and the set's texts were redone in PR #303).
- Owner's review pending of: the website, the king-falling ending, Rooky's horse look, the Three
  Phases of Chess lesson, the Section II Rooky question above.
- An earlier question to answer: whether the Ra7 "best move" hint was a bug (see the hints thread
  history; check `packages/chess-core/src/coach.js` hints against real positions).
- Game server, payments, email, store accounts and Unity: deferred (section 2).
- Deep test of 22 Dec, two rounds (PR #313 about 90 fixes, PR #315 about 130 more, both merged
  and deployed with the relay on 22 Dec; the relay fix closes a hole where a player could take
  over another player's connection with their peer id). The Home camera turn on full detail now
  runs at about 60 fps instead of every display frame (lag on 120-144 Hz screens).
  Owner's calls it left open: real-money purchases have no grown-up check; the website's Free plan
  says "Includes ads" but the privacy policy says no ads; the parent page's "no location / no
  analytics" against the privacy policy; terms say prices "in rupees"; privacy and terms are
  English only and the game links to neither; the season page shows one of three rewards at
  tiers 22 and 30; the Animations setting ignores a later reduced-motion switch; Xiangqi needs
  WebGL; the coach speaks English in every language; online games have no rematch; the bot never
  claims a draw; a pass-and-play review says "You won" from White's side; voiced lines needing new
  clips (7 Hindi lesson lines and the Hindi website tour use tum/aap against the rule, the
  Scandinavian "pins the c3 knight against nothing" line); lesson boards c05.l04 steps 0-1 and
  c11.l03 step 2 need new positions; on Pages `/icons/*` (manifest, service worker) answers the
  page, so add a `public/_redirects` line or move the paths.

**Deploying the game (as done so far):** on the owner's Mac, with Wrangler logged in:
`python3 apps/web-prototype/build.py`, stage `apps/web-prototype/public/.` + `dist/meshes` +
`dist/chackmate.html` renamed to `index.html`, delete files over 25 MiB, then
`npx wrangler@4 pages deploy <dir> --project-name chackmate --branch prod` and again with
`--project-name chackmate-beta --branch beta`. About 18,000 files (Pages caps at 20,000).
Deploy beta first and check it before live: the page's `CHACKLATE_LOOK_ID` must equal the one in
`dist/chackmate.html`, and a pack such as `meshes/navy.wasm` must answer as `application/wasm`
(a missing file answers with the page itself and status 200, so check the type, not the status).
The relay: `cd services/realtime && npx wrangler deploy` (only when `services/realtime` changed).

## 11. The reference pack (`chackmate-references.zip`)

| Folder | What |
| --- | --- |
| `website-mockups/` | The 16 Nov website brief (`brief-*.png`), the earlier mock-ups (`mock-m*.png`), hero icons |
| `menu-mockups/` | The 21 Nov game menu brief: Home, Play, vs AI, Play a Friend, Online, Variations, Journey |
| `characters/` | The 18 character/boss reference sheets |
| `sets/owner-reference-photos/` | The owner's photos for sets that have a real reference, named `<set>-<id>` |
| `sets/franchise-mood-only/` | Mood pictures for the three franchise-inspired sets: **never copy them** |
| `sets/design-sheets*/` | Design sheets shown to the owner for sets with no reference (incl. colour sets A/B/C) |
| `sets/picks/` | The design pictures the owner picked |
| `sets/per-piece-inputs/<set>/<side>-<type>.png` | One clean picture per piece, prepared as input for image-to-3D |
| `sets/balloon-audit/` | The audit of which live pieces look puffed |

The repo also holds per-piece cut-outs in `apps/web-prototype/tools/model/pics/<set>/`.

**`chackmate-colour-sets.zip`** (beside the reference pack): the eight older colour sets' design C,
one drawing per piece (`drawings-C/<set>-C-<type>.png`), Cocoa & Gilt C and Ruby & Pearl C as
modelled in the game room, the scripts that drew them, and a README with each set's style.

## 12. Things that went wrong before (so they don't again)

- TRELLIS on the CPU: one model per process and nothing else beside it (15 GB fills up).
- TRELLIS meshes are open and can fall into hundreds of loose bits or thousands of UV islands,
  which show as flakes in the game; `blpack.py` now stops on them. A new seed usually fixes it.
- A small piece cut from a lineup picture reads to TRELLIS as a flat relief: turn it to face
  front and mirror its clean half first (tools/model README section 8).
- Symmetric figures can come out of TRELLIS facing backwards: check the face (yaw 180).
- A background job in a cloud session dies when the session's turn ends unless it was started
  as a proper background task; long model runs were lost that way.

- Work lived only in a cloud machine and was lost when it was reset (Navy round 2). Push often.
- Two sessions changing the same mesh pack cannot be merged: one owner per pack.
- A slightly-too-small crop silently clips crowns and bases. Cut wide.
- Segment Anything can swallow a same-coloured neighbour or drop a thin staff; look every time.
- SDXL img2img at high strength invents details; clean the cut-out first.
- Big lathe parts that only touch leave dark rings in the game: sink them 1–2 mm into each other.
- In Blender, set an image's colour space before writing its pixels, or it renders black.
- Small glass gems render pale pink; use an opaque glossy material for rubies.
- Building pieces taller than the height table crowds the board.
- Website picture changes must stay small; the page was once near 16 MB.
- `page.screenshot` times out on a busy machine with the live scene: pause the scene
  (`__view.setPaused(true)`) and capture with CDP.
- On Safari, size the 3D canvas with `100lvh` so toolbars never resize it.
- Every online game must stay ≤ 10 minutes a side, and there is no free text chat.
