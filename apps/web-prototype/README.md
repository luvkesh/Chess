# Web game

The playable Chackmate client: a 3D chess game that runs from one HTML file. three.js and the fonts are vendored and inlined, so it makes no requests to CDNs or font services and works fully offline; online play turns on when it can reach the game server.

| File | What it is |
| --- | --- |
| `vendor/three.bundle.js` | three.js r180 with the post-processing and geometry add-ons the scene uses (MIT licence). |
| `vendor/fonts.css` | Cinzel, Cormorant Garamond and Jost, embedded as data (SIL Open Font Licence). |
| `src/kit3d.js` | Modelling kit: lathe profiles, flutes and carving, signed-distance sculpting, procedural marble, wood, malachite and lapis, shared materials. |
| `src/pieces3d.js` | The chess sets: the era sets, each with its own shapes, materials, backstory and a note on every piece, plus the colourways. |
| `src/landmarks3d.js` | The landmark outside each era room, modelled in 3D: the sky, the ground and the monument (the Pyramids, the Parthenon, the Colosseum, the Taj Mahal, the Hall of Supreme Harmony, the Grand Canal, the Savior on Spilled Blood, Times Square and the Eiffel Tower). Static parts are merged per material, lights are one point cloud per colour, and water gets a mirrored copy instead of a reflection pass. |
| `src/world3d.js` | Boards (inlaid fields in carved frames) and rooms. Outdoor rooms (Giza, the Colosseum, the Taj gardens, Times Square, the Champ de Mars) set the table on a terrace in front of the landmark; indoor rooms keep their walls and open three grand windows onto it. |
| `src/rooms3d.js` | Finished rooms: modelled and lit ahead of time (`tools/room`, README there), one pack each (`meshes/room-<id>.bin`), fetched when a player puts the room on. The room of the same id in `world3d.js` stands in until the pack is there, or if it cannot be had. |
| `src/scene.js` | The live table: camera framing around the menus, lighting, shadows, reflections, picking and dragging, move animations, the capture scenes (one unbroken move-and-capture sequence sized to the piece taken: the queen's 4 s, two 2 s sequences for a rook, bishop or knight and two 1 s sequences for a pawn, the two at each level taking turns; tap to skip), move trails in three strengths (king and queen, rook, bishop and knight, pawn) and twelve styles, a castling scene, the checkmate (the beaten king spins up, bursts with light and crashes down, a wave runs through its army and the winners jump for joy), and the renders used on menu cards. |
| `src/art.js` | Menu art: the animal portraits as gold-wire cloisonne enamel medals, crests, era banners and piece icons. Medals and banners use the rendered pictures in `src/art/` when the build has them. |
| `src/art/` | Pictures rendered from the game itself: the gold pieces on the medals (`piece-*.webp`) and each Journey era's painted view (`view-*.webp`). Made by `node tools/shoot-art.js` after a build, then `python3 tools/art-webp.py`; rerun both after changing the medal set or an era's view. |
| `src/app.js` | The app: home, play, the Journey Through Time, lessons, puzzles, training, review, collection, season, store and profile screens; the AI and coach run in Web Workers. |
| `src/minigames.js` | The six mini-games' rules, as pure functions over squares: Knight's Tour (with a Warnsdorff hint), Square Spotter, Pawn Race (pawns only, with its own small bot), Queen's Path (boards with guards and a known shortest way across), Memory Board (positions from the puzzles' real games) and Mate Rush (every mate in one the puzzles and lessons already teach, also with colours swapped). `app.js` plays them on the table. |
| `src/progress.js` | XP, levels, streaks, achievements, puzzle rating, mini-game scores and their daily reward cap, daily missions, season tiers, journey stages and cosmetic unlocks. Pure functions, tested in Node. |
| `src/audio.js` | Synthesised sound effects and music (Web Audio) plus recorded and spoken narration. Each room has its own music mood: a scale, chords and an instrument (harp, lyre, horn, sitar, guzheng, harpsichord, celesta or electric piano). |
| Audio guide | A card in the corner (top right on the home screen, top left in games and lessons, above the bottom panel on phones) where Rooky, or the era's friend on an era page, says what to do next on every screen, with Hear that again, a voice switch and hide. The lines are in `packages/content/guide.json`; `tools/voice/record-guide.py` records them into `public/guide/` with a pause after every comma and full stop. The voice switch also mutes stories and lessons, which have their own replay and voice buttons. Each era's story is read by its friend: `tools/voice/record-tales.py` records every page, question and answer into `public/tale/<era>/<key>.mp3`. Lessons are read by the coach voice from Settings, Toby (Rooky's own voice) by default. Where a host limits how many files a page carries (the live game artifact), publish the output of `node tools/voice/pack.js <out>` (`voice/packs.json` and 16 packs per voice) instead of `public/voice/`. |
| Words at the table | A Learn lesson (chapter 10, after Rules and etiquette) with its own speakers: Rooky says each line and the English word, then Priya says the word in Hindi beside it, and the last page lists every word to tap and hear. Lessons with `"voice": "rooky"` are recorded by `tools/voice/record-words.py` into `public/words/<who>/<key>.mp3`, not by the lesson voice packs. |
| `src/rules.js` | The rule book in games (the round book button by Music): check, castling, en passant, promotion and draws, each with a small board picture, a line on how it stands in this game, and its lesson. The rules that apply right now come first. Against a bot the clocks wait while it is open and a lesson opened from it returns to the game; a game against a person is never paused, so its lessons wait until the game ends. |
| Developer mode | Tap the version line at the bottom of Settings seven times (seven more turn it off). Shows tools to play any position from a FEN, grant items (on this device only, `progress.granted`), reset the streak and show the frame rate. |
| `src/i18n.js` | Languages, as Jong Club runs them. Every string a player reads goes through `t('area.key', vars)`; the strings live in `packages/content/i18n/<area>.json`, one file per area (home, play, learn, store, settings, tips...), each key holding every language side by side. The ten most spoken languages are set up (`ALL`); a language is offered once it is fully translated (`READY`; all ten are offered). The language picker is at the top of Settings, saved on the device; the first run guesses from `navigator.language`. Longer content (lessons, era stories, openings, endgames, variant rules, set stories) is translated in `packages/content/i18n/text/<lang>.json`, keyed by the English: `I18N.text(en)` looks a line up and `I18N.watch()` swaps any such line a screen writes; `node tools/i18n-text.js hi` lists what a language still misses, and the test fails on any gap. Names stay as they are: the characters, the game, and the sets, boards and rooms. Narration follows the language: a recorded clip in that language when there is one (`guide/<lang>/`, `pitch/<lang>/`, `tale/<lang>/`), otherwise the device's own voice for that language. Picking Hindi makes Priya the game-calls voice. Only the scripts of offered languages have their fonts packed (`tools/make-script-fonts.py` makes them). A non-Latin script loads its own fonts and drops letter-spacing and all caps; a right-to-left language (Arabic, Urdu) sets `dir="rtl"`, and the arrow and back icons turn round. A language listed under `"check"` on a line is a machine translation waiting for a native speaker; `node tools/i18n-review.js hi` lists them as CSV. |
| `src/net.js` | Online client: matchmaking, friend codes, account. Talks to `services/game-server`. |
| `src/club.js`, `src/places.js` | The Club: rankings by pool with Global, Country, City and Following filters, leagues, friends from codes, AI players (labelled) until the server opens, and the kid-safe place picker (time-zone guess, a pick that sticks, a city and GPS for grown-ups only). |
| `src/relay.js` | Online play with no game server: friend codes and worldwide matchmaking over the published page's live room (the artifact `room` capability, as in Jong Club). Used only while no server is connected, so the backend swaps to the server at launch. Every online game is timed (10 minutes a side at most); players see made-up names and send preset reactions only. |
| `src/shell.html` | Page template (no styles in it). |
| `src/game.css`, `src/menu.css` | The game's own styles and the menu system. Colours, fonts, spacing, language rules and utility classes come from the shared style guide, `packages/style` (README there), which the website uses too. Markup never sets `style=""` except for values computed at run time (a bar's width, a tint). |
| `public/` | Installable-app files the server hosts: `manifest.webmanifest`, the service worker `sw.js` (offline shell, push notifications) and icons drawn by `tools/make-icons.py`. |
| `build.py` | Inlines `packages/chess-core` (engine, coach), the vendored files, the files above and `packages/content` JSON into `dist/chackmate.html`. |
| `test/progress.test.js` | Progression rules. |
| `test/voice.test.js` | Voice lines and the recorded voice packs. |
| `test/guide.test.js` | Every screen and era stage has a guide line, and every clip matches its words and voice. |
| `test/tale.test.js` | Every era story page, question and answer has a clip in the era friend's voice. |
| `test/minigames.test.js` | Every mini-game board can be won: tours finish from every corner, the bot wins the breakthrough with b6!, every Queen's Path board has a way across, every Mate Rush position is a mate in one. |
| `test/rules.test.js` | The rule book's lines follow the position: castling allowed or blocked, en passant, promotion, check and draw warnings. |
| `test/i18n.test.js` | Every string in every language: fails on a missing or empty translation, a dropped `{placeholder}`, a `t()` key or `data-t` attribute with no string, or English that no longer matches the content, guide or coach text it translates. |
| `test/looks.test.js` | Every set, board and room the catalog and the Journey hand out exists in the 3D code. |
| `test/online.e2e.js` | Two pages play each other through a stand-in room (`test/fake-room.js`): a friend code game to checkmate with a reaction, worldwide pairing, a resignation and a loss on time. Needs Playwright: `node test/online.e2e.js` after a build. |
| `tools/layout-sweep.js` | Opens every menu screen, pop-up and in-game panel (games, clocks, lessons, puzzles, drills, mini-games, review, Xiangqi, rule book, win card) at 27 window sizes (phones upright and on their side, iPads, laptops to ultra-wide, browser zoom) in any of the 10 languages, scrolls each one, and lists overlapping or cut-off words, sideways scroll, things off screen, Rooky's face on a button, untranslated keys and small tap targets. Needs Playwright: `node tools/layout-sweep.js --sizes=all --langs=all --shots=out` after a build. |
| `tools/puzzle-flow.js` | Plays a Checkmate in N set in a real browser with solves, a wrong move and a shown solution: Next must always bring a new puzzle in order ("Puzzle n of m"), the words must speak of checkmate and a miss must reset the streak. Needs Playwright: `node tools/puzzle-flow.js` after a build. |
| `tools/button-contrast.js` | Every button style, in every panel that restyles buttons, keeps text at 4.5:1 contrast at rest and on hover, focus and press. Needs Playwright: `node tools/button-contrast.js` after a build. |
| `dist/chackmate.html` | The built game, committed so it can be opened directly. |

## Commands

Needs Node 22 and Python 3.

```sh
node test/progress.test.js   # or: npm test (runs all three tests)
python3 build.py             # or: npm run build
```

Open `dist/chackmate.html` to play offline. Served from the game server, the game is also an installable app (Settings → App) that opens without a connection and can send a daily reminder. Premium comes from the account's entitlements on the server; Profile has a device-only Premium preview switch for testing without one. To try purchases, run the server with `CHACKLATE_PAYMENTS=dev`. For online play, start the server (`services/game-server`) and open `http://localhost:8080/play`, or set the server address under Settings. After changing anything in `src/` or `packages/`, rebuild and commit `dist/`; CI fails if it is stale.

This is the reference client. The production iOS, Android, Mac and Windows clients are planned in Unity and will share the same engine rules, content files and server protocol.

## Rules for new looks

Children must be able to read the board at a glance, whatever the era:

- Every chess set keeps the standard outline for each piece type, however it is decorated.
- A board's dark squares must differ in colour from both sides of the set it comes with: no red pieces on red squares, blue on blue or green on green.
- Rooms never get chequered floors, because they read as a second chessboard around the table. `test/looks.test.js` checks this.
- Where a border pattern or a busy stone such as malachite runs under the coordinates, each letter sits on its own small tablet.
