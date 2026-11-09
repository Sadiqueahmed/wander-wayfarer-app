# TripWeave brand mark

Status: **concepts** (2026-11-09). The current "T in an amber square" is a placeholder. See TASKLIST.md → P9.5.

## Concepts (`concepts/`)
Three rough directions to pick from. They aren't final logos; a designer polishes the chosen one.

| Direction | Idea |
| --- | --- |
| A · Woven road | Two road ribbons cross over and under like a weave, and read as a T. The stem bends away like a road. |
| B · Loom diamond | The diamond with a heart from Northeast handloom borders (gamosa, mekhela): woven cloth and a place you're going to. |
| C · Pin and thread | A map pin drawn as one thread that ties a loop at the place and runs on as the road. |

Each comes in four SVGs on a 48×48 grid:
- `-colour`: the espresso app tile.
- `-colour-paper`: the paper tile.
- `-mono-dark` and `-mono-light`: one colour, transparent background.

Every one was checked at 16 px.

- **Preview:** open `concepts/preview.html` (published as a private page for review). It shows real sizes, one-colour versions, the lockup with the name, a browser tab and a phone home screen.
- **Regenerate:** run `node docs/brand/concepts/build.mjs docs/brand/concepts [page.html]`.

## Rules for the final mark
- Reads at 16 px and in a single colour. No gradients or fine detail in the symbol.
- Colours come from the brand palette (`src/lib/palette.ts`): espresso `#14120F`, paper `#FAF7F2`, amber `#D97706` (dark theme `#F59E0B`). The wordmark is set in DM Serif Display.
- No tribal symbol with a specific meaning is used without consent. Motifs stay abstract.
- Before paying a designer, check that "TripWeave" is free to trademark (India first) and that the domains are available.
