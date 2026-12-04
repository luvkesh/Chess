# Chackmate style guide

One source for how the game (`apps/web-prototype`) and the website (`apps/website`) look.
Every colour, font, radius and spacing step is a token defined once in `tokens.css`; every
element that looks the same in two places is one rule, used in both. CI checks this
(`test/style.test.js`).

## Files

| File | What it holds |
| --- | --- |
| `tokens.css` | Design tokens on `:root`: palette, gold gradients (`--gold-text`, `--gold-grad`, `--gold-ring`, `--edge`), type stacks, radius, shadows, motion, the 18px spacing rhythm and the menu surfaces from the reference pictures (`--m-*`). |
| `i18n.css` | Language rules: no tracking or all caps in scripts without capitals, upright quotes where there is no true italic, more line height for vowel marks, right-to-left rows. |
| `utilities.css` | Small layout helpers (`.row.mid`, `.row.start`, `.grow`, `.block`, `.hbox`, `.mt-9`, `.mt-18`, `.mt-27`, `.mb-9`, `.mb-18`, `.m-b9`, `.my-9`, `.fs-s`). Loaded last. |
| `test/style.test.js` | The checks below. |

Each build inlines them into its single page. The game: fonts, `tokens.css`, `i18n.css`,
`src/game.css`, `src/menu.css`, `utilities.css`. The website: fonts, `tokens.css`,
`apps/website/src/site.css`.

### Where the website still differs (waiting for the user's pick)
`site.css` keeps its own value for five tokens until one look is chosen for each: the page
background `--bg`, `--faint` text, `--gold-3`, the hairline `--line` and the card radius `--r`
(22px against the game's 18px). The gold button and the gold lettering gradient (`--gold-grad`
on the website, `--m-cta` and `--gold-text` in the game) also differ. `test/style.test.js`
lists them in `PENDING`; once chosen, the value moves to `tokens.css` and the line goes.

## Rules

- **No styles in the page.** Page templates hold a `/*CSS*/` placeholder only. Markup and
  scripts never write `style=""` for a fixed look; use a utility or the component's rule. A
  value computed at run time (a progress bar's width, an item's tint) may go inline.
- **Tokens once.** Colours, fonts, radii and spacing come from `tokens.css`. A stylesheet may
  not redefine a token; if a new colour is needed, add it here with a name that says its use.
- **One file per picture.** The same picture, sound or mesh is committed once and referenced by
  both apps (for example the crest: `apps/web-prototype/src/crest.webp`, inlined by both builds;
  the mesh packs: `apps/web-prototype/meshes/`, copied to `dist/` by the build, not committed
  there).
- **One definition per element.** Before adding a card, button, pill, badge, divider, carousel
  dot or section header, look for the existing one and reuse or extend it.

## Type

- `--caps` (Cinzel): short display words and numbers only (labels, prices, counters). Not all
  caps everywhere.
- `--serif` (Cormorant Garamond, 600 for headings): longer headings and the italic lines under
  titles.
- `--body` (Jost): body text and controls.
- Lining figures everywhere (`font-feature-settings: 'lnum'`), because Cormorant's old-style 1
  reads as a dotless i.

## Spacing and shape

- Rhythm: 9 / 18 / 27 / 36 px (`--u-half`, `--u`, `--u-2`). Paddings, gaps and margins use these.
- Radius `--r` (18px) for cards and sheets; pills are fully round.

## House rules that are part of the look

- Premium, never casino. A single gold rule under headings; no diamond ornaments.
- Feature, lesson and hero icons are 3D illustrated colour renders; only small UI controls are
  drawn SVG line icons.
- Arrows never overlap text. No repeated item in any showcase.
- Respect `prefers-reduced-motion`.
- Check desktop, iPad and 390px phone width for overlap, clipped text and sideways scroll
  (`apps/web-prototype/tools/layout-sweep.js` for the game).
