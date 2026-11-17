# Sizing: phones first, every device

Ridgeloom runs as a website and as an Android app (the same code in a WebView). Most riders use it on a phone, often outdoors, sometimes with gloves. These rules decide how big things are. `scripts/audit-sizes.mjs` measures them.

## Devices we check
| Width (CSS px) | Stands for |
|---|---|
| 320 | Small Android phones, iPhone SE (1st gen) |
| 360 | The most common Android width |
| 384 | Galaxy A55 (the owner's test phone, density 450) |
| 412 | Pixel and large Android phones |
| 430 | Large iPhones |
| 600 | Foldables (open) and small tablets |
| 768 | Tablet, portrait |
| 1024 | Tablet, landscape, and small laptops |
| 1280 / 1440 | Desktop |

Breakpoints are Tailwind's: phones are under `sm` (640). `md` is 768 and `lg` is 1024. The text and density rules below are for phones. From `sm` up, layouts get roomier.

**Touch follows the finger, not the width.** Tablets (an iPad, an Android tablet, an open foldable) are touch screens, so the touch rules apply to them too. A control is sized for touch first, then shrinks to its desktop size with the `desk:` variant (`tailwind.config.ts`): from 640 px up, and only with a mouse or trackpad (`hover: hover` and `pointer: fine`). For example, `h-10 desk:h-9`. Don't shrink a control with `sm:` or `lg:`: that shrinks it on tablets too.

## Text (phones)
| Use | Size |
|---|---|
| Page title (`PageHeader`) | 24 px (`text-2xl`) |
| Section title (`Section`, rows) | 20 px (`text-xl`), or 18 px for row headings |
| Card title | 17 px, at most 2 lines |
| Body text | 15–16 px |
| Secondary text | 12–14 px |
| Smallest label (tags, chips, captions) | 11 px. Nothing smaller. |
| Text inputs | 16 px. Smaller makes iPhones zoom in on focus. |

## Touch (phones and touch tablets)
- Anything you tap is at least **40 px** tall and wide. Chips, pills and icon buttons included. Use `desk:` for the smaller desktop size.
- Text boxes stay 16 px on touch screens (`text-base desk:text-sm`): iPads zoom in on smaller text too.
- Leave at least **8 px** between two things you can tap.
- Riding screens (Ride mode, SOS, Road) go bigger: 48 px or more. They're used on a moving bike. Put `ride-size` on the screen's wrapper (not the header or footer): `src/index.css` makes every button, input and button-styled link inside it at least 48 px on phones.
- Links inside running text are exempt. They're sized by the text around them.

## Density (phones)
- **Rows that scroll sideways:** each card is `min(15.5rem, 68vw)` wide (about 250 px on a 384 px phone), so the next card peeks in. That's the cue that the row scrolls.
- **Stay cards:** about 260 px tall or less.
  - With no photo, the type tag, Verified and Save sit on a slim 48 px band, not on a big placeholder.
  - At most 2 feature chips, then "+N".
  - The price and the Call/WhatsApp buttons share one row.
- **Lists:** full-width cards, one per row.
- **Spacing steps:** 8, 12 and 16 px. Page side padding is 16 px.
- **Above the fold:** on a list screen, the controls (switches, search, chips, count line) take about 200 px or less. The first content shows on the first screen.
- **Floating buttons** (the Map/List pill and the guide bubble): a list leaves enough room at the bottom that they never cover its last card's buttons.

## Checking
```sh
npm run dev   # in another terminal
node scripts/audit-sizes.mjs --out audit-out               # every route × every width
node scripts/audit-sizes.mjs --widths 384 --routes /stays  # one screen
```
`audit-out/report.md` lists, per route and width:
- sideways scroll;
- tappable things under 40 px;
- text under 11 px;
- px of controls before the first card;
- the biggest card;
- page errors.

The audit runs 1024 px and narrower as a touch screen (a tablet in landscape), and 1280 and 1440 with a mouse. Mapbox's attribution links are exempt: they're its required credit.

Screenshots are in `audit-out/<width>/`. Check the real app on a phone as well: the WebView can differ from desktop Chrome.
