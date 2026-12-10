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
| `components.css` | Shared components, one definition each: the gold button (`.btn.gold`, `.btn.primary`, `.cta`) and the outline button (`.btn.line`, `.btn.outline`). Apps set only their size and place. |
| `utilities.css` | Small layout helpers (`.row.mid`, `.row.start`, `.grow`, `.block`, `.hbox`, `.mt-9`, `.mt-18`, `.mt-27`, `.mb-9`, `.mb-18`, `.m-b9`, `.my-9`, `.fs-s`). Loaded last. |
| `test/style.test.js` | The checks below. |

Each build inlines them into its single page. The game: fonts, `tokens.css`, `i18n.css`, `components.css`,
`src/game.css`, `src/menu.css`, `utilities.css`. The website: fonts, `tokens.css`,
`components.css`, `apps/website/src/site.css`.

### One look, chosen by the user (4 Dec 2026)
Where the game and the website drew the same element differently, the user picked the website's
look for all of them: the gold button and its outline partner (`components.css`), the gold
lettering (`--gold-grad`), card corners (`--r`, 22px) and edge (`--line`), and small grey text
(`--faint`). The page background stays separate on purpose: the game's room backdrop is `--bg`
here; the website sets its own lighter `--bg` in `site.css` (the one override the CI check allows).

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
- Radius `--r` (22px) for cards and sheets; pills are fully round.

## House rules that are part of the look

- Premium, never casino. A single gold rule under headings; no diamond ornaments.
- Feature, lesson and hero icons are 3D illustrated colour renders; only small UI controls are
  drawn SVG line icons.
- Arrows never overlap text. No repeated item in any showcase.
- Respect `prefers-reduced-motion`.
- Check desktop, iPad and 390px phone width for overlap, clipped text and sideways scroll
  (`apps/web-prototype/tools/layout-sweep.js` for the game).
