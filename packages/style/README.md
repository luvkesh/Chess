# Chackmate style guide

One source for how the game (`apps/web-prototype`) and the website (`apps/website`) look.
Every colour, font, radius and spacing step is a token defined once in `tokens.css`; every
element that looks the same in two places is one rule, used in both. The game comes in two
looks, dark and light, from the same rules. CI checks all of this (`test/style.test.js`).

To see every token and part in both looks side by side, build the living style guide:

    python3 packages/style/guide/build.py     # writes packages/style/guide/dist/style-guide.html

It draws each part with these same stylesheets, so it is never out of date with the game.

## Files

| File | What it holds |
| --- | --- |
| `tokens.css` | Design tokens. A block the same in both looks (type, the type scale `--fs-*`, radius, motion, the 18px rhythm, and materials: the gold button and lettering, coins, parchment, clocks, the flat board), then the colours of each look: `:root, [data-scheme="dark"]` and `[data-scheme="light"]`, under the same names. |
| `i18n.css` | Language rules: no tracking or all caps in scripts without capitals, upright quotes where there is no true italic, more line height for vowel marks, right-to-left rows. |
| `components.css` | Shared with the website, one definition each: the gold button (`.btn.gold`, `.btn.primary`, `.cta`) and the outline button (`.btn.line`, `.btn.outline`). |
| `kit.css` | The game's UI kit: the base every element starts from, then every part the game's screens are built from (catalogue below). The game's own stylesheets place and size these parts; they do not restyle them. |
| `utilities.css` | Small layout helpers (`.row.mid`, `.row.start`, `.grow`, `.block`, `.hbox`, `.mt-9`, `.mt-18`, `.mt-27`, `.mb-9`, `.mb-18`, `.m-b9`, `.my-9`, `.fs-s`). Loaded last. |
| `guide/` | The living style guide: `index.html` (the specimens), `guide.css` (the frame round them), `build.py`. |
| `test/style.test.js` | The checks below. |

Each build inlines them into its single page. The game: fonts, `tokens.css`, `i18n.css`,
`components.css`, `kit.css`, `src/game.css`, `src/menu.css`, `utilities.css`. The website: fonts,
`tokens.css`, `components.css`, `apps/website/src/site.css`.

### One look, chosen by the user (4 Dec 2026)
Where the game and the website drew the same element differently, the user picked the website's
look for all of them: the gold button and its outline partner (`components.css`), the gold
lettering (`--gold-grad`), card corners (`--r`, 22px) and edge (`--line`), and small grey text
(`--faint`). The page background stays separate on purpose: the game's room backdrop is `--bg`
here; the website sets its own lighter `--bg` in `site.css` (the one override the CI check allows).

## Two looks: dark and light

- **Dark** ("cocoa": dark glass and gold leaf over the room at night) is the website's only look
  and the game's look for players from before there was a choice. **Light** ("ivory": cream card
  stock, cocoa ink and bronze-gold, like a chocolatier's box) is the game's other look.
- The look is `data-scheme="dark"` or `"light"` on `<html>`. A player picks it in Settings, Look:
  Light, Dark or Match device (`state.settings.scheme`: `light`, `dark`, `auto`). A new player is
  asked once, on Home before the placement offer ("Light or dark?"); the default is Match device.
  A small script at the top of `src/shell.html` sets the look before anything is drawn, and the
  phone's browser bar takes the page colour (`--bg`).
- Any element can carry `data-scheme` too: its inside takes that look, whatever the page's. The
  look picker's tiles draw a little Home in each look this way, and the season card stays a plum
  evening in both.
- Every colour that differs between the looks is a token in both look blocks, under one name.
  Colours with an alpha come from a channel token: `rgb(var(--gold-rgb) / 0.12)` is a 12% gold
  wash in either look. Effects follow the same rule: the room behind the menus (`--room-dim`,
  `--veil-*`), gold lettering (`--gold-text`, `--letter-glow`), the chosen chip (`--sel-bg`,
  `--sel-ring`).
- **Adding a colour:** give it a name that says its use and a value in both look blocks (or, for
  an object that looks the same in both, one value in the shared block). Never write a colour in
  a stylesheet; the test fails if one does.

## The game's UI kit (`kit.css`)

| Part | Classes | Use |
| --- | --- | --- |
| Base | `*`, `button`, `img`, `:focus-visible`, `.sr` | What every element starts from; the gold focus ring. |
| Type | `.eyebrow`, `.lbl`, `.sec`, `.label` | Small gold labels; a section's label with its rule running off to the right. |
| Page heads | `.mh` (`.medal`, `.bar-v`, `.tx`, `h1`, `.line`, `.aside`, `.back`), `.ph`, `.backlink`, `.subnav` | A page opens with its 3D medal, a gold bar, the title and its italic line. |
| Buttons | `.cta`, `.cta2`, `.btn` (`.primary`, `.outline`, `.ghost`, `.warn`, `.small`, `.icon`), `.round`, `.go`, `.go2` | The gold button for the one main step and the glass one beside it; the panel's smaller buttons over the board; round buttons and the gold arrow that ends a card. |
| Choices | `.chips`/`.chip`, `.seg` (radios), `.picktabs`, `.tabs2`, `.tabs`, `.dots` | One choice of a few: the chosen chip is filled and wears a gold check at its corner. |
| Controls | `.toggle` (switch, slider, drop-down), `.field`, `.text-in`, `.codein`, `.err`, `.fine` | Settings rows: words on the left, the control on the far side, real form controls underneath. |
| Cards | `.ac` (`.tall`, `.slim`, `.char`, `.locked`, `.badge`, `.pic`, `.tx`), `.ac-grid`, `.rivals`/`.rival` | The action card: a 3D picture, a title and its italic line, a round gold arrow. |
| Pop-ups | `.modal`, `.card` (`.wide`, `.sheet`), `.sh-head`, `.sh-foot`, `.sh-rule`, `.opt`, `.blk`, `.infobox`, `.codeline`, `.facts`, `.waiting` | A pop-up opens with its medals and the title between two gold rules, then rows of choices, then its two buttons. |
| Notes and progress | `.toasts`/`.toast` (`.ach`, `.bad`), `.pill` (`.gold`, `.lock`, `.coins`), `.bar`, `.glass`, `.callout` | A note slides in under the menu bar and leaves by itself. |
| Light or dark | `.looks`, `.look`, `.look-mini`, `.look-card`, `.look-ask` | Settings, Look and the first-run question. |

The game's own stylesheets hold the stage and the screens: `src/game.css` (the room, the board,
the game panels, lessons, puzzles) and `src/menu.css` (the menu bar, the page frame, each menu
screen's layout).

## Rules

- **No styles in the page.** Page templates hold a `/*CSS*/` placeholder only. Markup and
  scripts never write `style=""` for a fixed look; use a utility or the component's rule. A
  value computed at run time (a progress bar's width, an item's tint) may go inline.
- **Tokens once.** Colours, fonts, radii and spacing come from `tokens.css`. A stylesheet may
  not redefine a token; if a new value is needed, add it there with a name that says its use.
- **No colour written out.** The game's stylesheets (`components.css`, `kit.css`, `utilities.css`,
  `i18n.css`, `guide/guide.css`, `src/game.css`, `src/menu.css`) take every colour from a token. A
  picture inside `url()` may draw with its own colours, and a mask may use black.
- **Both looks.** Every token the dark look sets, the light look sets too, and the other way round.
- **Every token read is set.** A `var(--x)` without a fallback must name a token or a variable a
  stylesheet or script sets (a slider's `--fill`, say); a name that nothing sets draws nothing.
- **One file per picture.** The same picture, sound or mesh is committed once and referenced by
  both apps (for example the crest: `apps/web-prototype/src/crest.webp`, inlined by both builds;
  the mesh packs: `apps/web-prototype/meshes/`, copied to `dist/` by the build, not committed
  there).
- **One definition per element.** Before adding a card, button, pill, badge, divider, carousel
  dot or section header, look for the existing one in the kit and reuse or extend it. A part used
  on more than one screen belongs in `kit.css`, not in a screen's stylesheet.

## Type

- `--caps` (Cinzel): short display words and numbers only (labels, prices, counters). Not all
  caps everywhere.
- `--serif` (Cormorant Garamond, 600 to 700 for headings): longer headings and the italic lines
  under titles.
- `--body` (Jost): body text and controls.
- The scale: `--fs-xs` 12, `--fs-s` 13, `--fs-m` 15, `--fs-l` 17, `--fs-xl` 20 px. Body text is
  never under 13px, italic serif lines never under 16px.
- Lining figures everywhere (`font-feature-settings: 'lnum'`), because Cormorant's old-style 1
  reads as a dotless i.

## Spacing and shape

- Rhythm: 9 / 18 / 27 / 36 px (`--u-half`, `--u`, `--u-2`). Paddings, gaps and margins use these.
- Radius `--r` (22px) for cards and sheets, `--r-m` (14px) for panels, `--r-s` (10px) for small
  parts; chips and buttons are fully round.

## House rules that are part of the look

- Premium, never casino. A single gold rule under headings; no diamond ornaments.
- Feature, lesson and hero icons are 3D illustrated colour renders; only small UI controls are
  drawn SVG line icons.
- Arrows never overlap text. No repeated item in any showcase.
- Respect `prefers-reduced-motion`.
- Check desktop, iPad and 390px phone width for overlap, clipped text and sideways scroll, in
  both looks (`apps/web-prototype/tools/layout-sweep.js` for the game).
