---
name: Job Goblin
description: Hunts the listings. You click Submit. A hunter's field guide for a daily job-triage list.
colors:
  lichen-paper: "#f1f5ea"
  lichen-shade: "#e4ebda"
  plate-paper: "#fafcf6"
  forest-ink: "#052315"
  lichen-grey: "#485f4c"
  hairline-moss: "#c9d2bd"
  survey-wash: "#f0edb7"
  trail-blaze: "#fe630b"
  blaze-text: "#b52300"
  on-blaze: "#052315"
  go-signal: "#006836"
  go-paint: "#007e46"
  ochre-caution: "#8e5400"
  night-forest: "#06170e"
  night-forest-2: "#0c2217"
  night-plate: "#0b1e14"
  night-ink: "#eaeddb"
  night-grey: "#99aa96"
  night-hairline: "#253b2f"
  night-wash: "#2d2a09"
  night-blaze: "#ff7527"
  night-blaze-text: "#ff8c53"
  night-go: "#63d18f"
  night-go-paint: "#4cbf7c"
  night-ochre: "#e8b25a"
typography:
  display:
    fontFamily: "Newsreader Variable, Iowan Old Style, Georgia, serif"
    fontSize: "clamp(2.6rem, 7vw, 6rem)"
    fontWeight: 500
    lineHeight: 0.96
    letterSpacing: "-0.03em"
    fontFeature: "font-optical-sizing: auto"
  headline:
    fontFamily: "Newsreader Variable, Iowan Old Style, Georgia, serif"
    fontSize: "clamp(32px, 3.2vw, 46px)"
    fontWeight: 600
    lineHeight: 1.02
    letterSpacing: "-0.015em"
  title:
    fontFamily: "Newsreader Variable, Iowan Old Style, Georgia, serif"
    fontSize: "18px"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "-0.005em"
  body:
    fontFamily: "Archivo Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.5
    fontVariation: "font-stretch: 94%"
  label:
    fontFamily: "Archivo Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 650
    letterSpacing: "0.04em"
    fontVariation: "font-stretch: 86%"
  numeral:
    fontFamily: "Newsreader Variable, Iowan Old Style, Georgia, serif"
    fontSize: "25px"
    fontWeight: 600
    lineHeight: 1
    letterSpacing: "-0.02em"
    fontFeature: "tabular-nums lining-nums"
rounded:
  tag: "3px"
  control: "4px"
  tab: "8px"
  modal: "6px"
spacing:
  xs: "6px"
  sm: "12px"
  md: "18px"
  lg: "28px"
  xl: "52px"
components:
  button-primary:
    backgroundColor: "{colors.trail-blaze}"
    textColor: "{colors.on-blaze}"
    rounded: "{rounded.control}"
    padding: "0 16px"
    height: "40px"
  button-primary-hover:
    backgroundColor: "{colors.trail-blaze}"
  button-secondary:
    backgroundColor: "transparent"
    textColor: "{colors.forest-ink}"
    rounded: "{rounded.control}"
    padding: "0 16px"
    height: "40px"
  button-secondary-hover:
    backgroundColor: "{colors.lichen-shade}"
  button-ink:
    backgroundColor: "{colors.forest-ink}"
    textColor: "{colors.lichen-paper}"
    rounded: "{rounded.control}"
    padding: "0 16px"
    height: "40px"
  input:
    backgroundColor: "{colors.plate-paper}"
    textColor: "{colors.forest-ink}"
    rounded: "{rounded.control}"
    padding: "9px 13px"
    height: "42px"
  tag:
    backgroundColor: "transparent"
    textColor: "{colors.forest-ink}"
    typography: "{typography.label}"
    rounded: "{rounded.tag}"
    padding: "0 8px"
    height: "24px"
  tag-hot:
    backgroundColor: "{colors.forest-ink}"
    textColor: "{colors.lichen-paper}"
  tag-alert:
    backgroundColor: "{colors.trail-blaze}"
    textColor: "{colors.on-blaze}"
  nav-tab:
    backgroundColor: "{colors.lichen-shade}"
    textColor: "{colors.forest-ink}"
    rounded: "{rounded.tab}"
    padding: "0 14px 0 12px"
    height: "44px"
  nav-tab-current:
    backgroundColor: "{colors.forest-ink}"
    textColor: "{colors.lichen-paper}"
  next-plate:
    backgroundColor: "{colors.plate-paper}"
    textColor: "{colors.forest-ink}"
    rounded: "{rounded.control}"
    padding: "22px"
  tally:
    textColor: "{colors.forest-ink}"
    typography: "{typography.numeral}"
    width: "48px"
  tally-top:
    textColor: "{colors.blaze-text}"
---

# Design System: Job Goblin

## Overview

**Creative North Star: "The Hunter's Field Guide"**

The tagline is "Hunts the listings", so the app is a trapper's field guide: every posting is a specimen entry you sight, judge and log. The ground is pale lichen paper, the ink is forest, and structure comes from hairline rules rather than boxes. The list is a ruled ledger. There is no card chrome and nothing casts a shadow at rest. Night is the same guide read in the forest after dark.

One loud paint, trail-blaze orange, does all the shouting, and it is rationed to about four places per screen. Everything else is ink on paper. Display and titles are a sturdy specimen serif with optical sizing; rows, labels and controls are narrowed Archivo with tabular figures. Scores are tally marks, navigation is a fore-edge tab rail, and one ornament, the book rule (thick over thin), recurs.

The system refuses white rounded cards in a bento grid, and it refuses the loud painted jeepney sign shop it replaced. The audience is a student triaging a ranked list daily, so density and scannability beat spectacle; the one authored flourish is a once-per-session entrance.

**Key Characteristics:**
- Lichen paper, forest ink, hairline rules, flat at rest
- One accent, trail-blaze orange, about four uses per screen
- Newsreader serif (display, titles, numerals) over narrowed Archivo (rows, labels)
- Tally-mark scores; stage carried by rule form; fore-edge tab rail
- Book rule is the only recurring ornament

## Colors

A near-monochrome forest palette: green-tinted papers and inks, with a single orange paint and a go-signal green for positive state. All values are `light-dark()` pairs on `:root`.

### Primary
- **Trail-Blaze Orange** (#fe630b light, #ff7527 night): the one loud paint. Fills only, always with Forest Ink text (#052315, fixed in both modes). Primary button, alert tag, active toggle, the offer stage, the task ticket, the next-plate tab.
- **Blaze Text Rust** (#b52300 light, #ff8c53 night): the text and numeral form of orange, for the top-tier tally, the headline count, link hover, error text and list markers. It also sets the caret and the Today headline emphasis.

### Secondary
- **Survey Wash** (#f0edb7 light, #2d2a09 night): a pale survey-tape yellow. Warn tags, drop-zone and drag-over lanes, the "landed" flash on a changed row, keyboard-focus row background.

### Tertiary
- **Go Signal Green** (#006836 text, #007e46 paint; night #63d18f, #4cbf7c): what you have and what fits. Have-bars, positive fit labels, up deltas, bullet checks, the connected lamp, toast icon.
- **Ochre Caution** (#8e5400 light, #e8b25a night): defined as `--warn` for cautionary text; the build barely uses it.

### Neutral
- **Lichen Paper** (#f1f5ea / night forest #06170e): page ground.
- **Pressed Lichen** (#e4ebda / #0c2217): rail ground, hover rows, skeletons, quiet-button hover.
- **Plate Paper** (#fafcf6 / #0b1e14): inputs, the next plate, description box, bar tracks.
- **Forest Ink** (#052315 / lichen ink #eaeddb): text, every rule, every outline and focus ring.
- **Lichen Grey** (#485f4c / #99aa96): secondary text and placeholders.
- **Hairline Moss** (#c9d2bd / #253b2f): 1px row separators and lane dividers.

### Named Rules
**The Four Blazes Rule.** Orange appears about four times per screen: the primary action, the top-score mark, the count in the headline, the active filter or the next-plate tab. Its rarity is the point.

**The Blaze Text Rule.** Orange text is never the fill value. Fill #fe630b carries ink text; on paper, orange text is #b52300; on night forest it is #ff8c53.

**The Go Signal Rule.** Green is positive state only. It never carries meaning alone: bars pair it with labels and gaps use hatching.

## Typography

**Display Font:** Newsreader Variable (with Iowan Old Style, Georgia, serif), optical sizing automatic
**Body Font:** Archivo Variable (with ui-sans-serif, system-ui, sans-serif), width axis narrowed
**Label Font:** Archivo at narrower width (86%) for tags

**Character:** A bookish specimen serif that reads as printed field-guide plates, set against a narrowed grotesque that fits dense ledger rows. Body sits at 94% width; tags drop to 86%.

### Hierarchy
- **Display** (500, clamp(2.6rem, 7vw, 6rem), 0.96): the Today headline only, max 14ch, letter-spacing -0.03em; the count sits in italic 600 blaze text. Chapter titles on reading views use the same weight at clamp(1.8rem, 3vw, 2.6rem), up to 4.8rem for the opening chapter.
- **Headline** (600, clamp(32px, 3.2vw, 46px), 1.02): page title in the top bar.
- **Title** (600, 16 to 28px, 1.1 to 1.25): row titles 18px, plate and section titles 24px, drawer title up to 38px, lane and entry titles 16 to 17px.
- **Body** (400, 15px, 1.5; Archivo at 94% width): running text; reading prose caps at 62 to 68ch, lede in Newsreader 19 to 22px/1.6.
- **Label** (650, 12 to 13.5px; tags uppercase at 0.04em, 86% width): tags, stage labels, field labels, meta lines in Lichen Grey.
- **Numeral** (600 serif, 25px; 22 to 28 by tier, 52 to 56 large, tabular and lining figures): scores, funnel counts (44px), fare-strip facts (20px).

### Named Rules
**The Specimen and Ledger Rule.** Serif for things you read as names and numbers (titles, scores, counts); narrowed sans for things you scan or press (rows, labels, controls). Figures in lists are always tabular.

## Layout

A 232px fore-edge rail fixed at left, with the main column offset by it and padded `clamp(18px, 3.4vw, 56px)`; content caps at 1240px, reading views (Insights, About) at 880px. Today is a two-column grid, ledger on the left and a 330px side column (next plate, pipeline) on the right, 52px apart. Spacing rhythm is loose 6 / 12 / 18 / 28 / 52px; sections are separated by rules and generous top padding, not boxes.

Ledger rows are a four-column grid: 56px tally, flexible title block, tags, and a 150px end column with source and actions. Profile is a settings document: a 240px label column beside a 680px body. Pipeline lanes scroll horizontally in 168px minimum columns with scroll-snap.

Responsive: at 1100px Today and ledger rows collapse to one column and the side column moves under the next plate. At 820px the rail becomes a bottom tab bar with the goblin mark perched on its top edge, and `--rail` goes to 0. At 640px the fare strip becomes a two-column grid. On coarse pointers and under 820px every control is 44px tall and inputs are 16px.

Fixed layers (rail, toasts, task ticket, skip link) sit outside `#smooth-wrapper`; only `#smooth-content` scrolls through ScrollSmoother. Native modal dialogs live in the top layer and pause the smoother while open.

### Named Rules
**The Outside the Wrapper Rule.** Anything position-fixed lives outside `#smooth-wrapper`, or the smoother will drag it.

## Elevation & Depth

Flat. Depth is carried by ink rules and tonal steps (lichen paper, pressed lichen, plate paper), plus a translucent forest scrim behind dialogs (55% ink mixed). Drawers and modals are separated from the page by a 2px ink border, not a shadow. State is shown by background change (hover row, wash flash) and a 1px press on buttons.

### Named Rules
**The Flat Paper Rule.** Surfaces are flat at rest. A shadow is not part of this system's vocabulary.

## Shapes

Square-shouldered paper. Controls and plates are 4px corners, tags 3px, modals 6px, and nav tabs 8px on the outer side only (a fore-edge tab, flat against the rail). Borders are 1.5px ink on controls, 1px hairline between rows, 2px ink to open a list or section. Focus is a 3px ink outline at 2px offset.

The **book rule** is a 3px ink rule over a 1px ink rule, 3px apart, under every page title and across the top of drawers and modals. It is the one recurring ornament.

**Stage is carried by rule form, never hue alone.** Saved is solid, prepared dashed, submitted heavy (4px), interview double (5px), offer a blaze fill with ink border, rejected struck through or dotted and muted. The same grammar marks lane heads and the Today pipeline tabs.

## Components

### Buttons
- **Shape:** 4px corners, 1.5px ink border, 40px tall (34px small, 30px extra small, 44px on coarse pointers), 16px side padding, 14px at weight 650.
- **Primary (blaze):** Trail-blaze fill, forest ink text; hover mixes 12% ink into the fill. One per screen.
- **Secondary (default):** transparent with ink outline; hover fills Pressed Lichen.
- **Ink:** forest fill with lichen text for committed secondary actions.
- **Quiet / icon:** borderless, hover fill only; icon button is 40px square.
- **Press / busy:** 1px downward press; busy and disabled fall to 55% opacity.

### Tags and chips
- **Style:** 24px tall, 3px corners, 1px ink border, 12px uppercase narrow label. Hot is ink-filled, warn is survey wash, alert is blaze-filled. Input chips drop the uppercase and carry a 18px remove target.

### Tally marks (signature)
- **Form:** a serif numeral over ten ticks; the lit ticks are masked to the score and the rest remain as faint stubs. 48px wide in rows, 40px in lane entries, 96px large in the drawer. Unscored shows a dash over dotted ticks.
- **Tiers:** below 40 is low (muted, 400, 22px); 40 up to min_score is mid (500); min_score up to 80 is good (650); 80 and above is top (700, 28px, blaze text and ticks). Weight and size step with the tier, so color is never the only signal.
- **Entrance:** marks stamp in (scale 1.4 to 1, slight rotation, fade) with a short stagger.

### Ledger rows and lanes
- **Row:** 12px vertical padding, 1px hairline below, 2px ink rule above the list. Title is serif 18px, two-line clamp; company and source are muted narrow text. Hover fills Pressed Lichen; the whole row is one stretched open button. A changed row flashes survey wash with an ink inset for 1.2s.
- **Lane (Pipeline):** hairline-divided columns whose head carries a heavy rule in the stage's rule form; entries are draggable with a select fallback.

### Inputs / Fields
- **Style:** 42px tall, 1.5px ink stroke, 4px corners, Plate Paper fill, placeholder in Lichen Grey. Select uses a chevron background. Search shows a leading icon and a kbd hint.
- **Focus:** 3px ink outline, 1px offset. The tag-input wrapper takes the ring on focus-within.
- **Segmented and toggle:** ink-bordered; pressed segment fills ink, pressed toggle fills blaze.

### Navigation
- **Fore-edge tab rail:** each chapter is a 44px tab poking past the rail, rounded 8px on its outer side. The current tab extends 6px further, fills Forest Ink with lichen text. Counts are tabular at the right edge. Under 820px the rail is a bottom bar of equal tabs with a goblin-mark tab above it.
- **Pipeline on Today:** the same tab idea turned sideways. Each stage is a row whose minimum height is 44px plus 12px per item (capped at 6), with a tab at the left in the stage's rule form; an empty stage is a dashed outline and muted.

### Next plate
- A 1.5px ink plate on Plate Paper, 22px padding, with one 44px blaze tab hanging off its top edge, serif title and a single action. It is the one place orange says "do this next".

### Drawers and modals
- Native `<dialog>`: the job and outreach drawers slide in from the right (700px, 2px ink left border, translate transition 0.32s); report and new-outreach modals are centered 580px with 2px ink border and 6px corners. Both open under a book rule and are dismissed by Esc or outside press, and both pause ScrollSmoother.

### Toasts and task ticket
- Ink toasts (blaze for errors) at bottom right, a blaze ticket at bottom left for running tasks, both rise in 0.35s. Fixed, outside the wrapper. Both currently carry a soft shadow, noted below.

## Do's and Don'ts

### Do:
- **Do** set orange fills with forest ink text (#052315 on #fe630b); use #b52300 (light) or #ff8c53 (night) when orange is text.
- **Do** keep orange to about four places per screen.
- **Do** carry tier, stage and fit with weight, size, rule form or hatching as well as color.
- **Do** open lists with a 2px ink rule and separate rows with a 1px hairline (#c9d2bd).
- **Do** keep 4px corners on controls and plates, 3px on tags, 6px on modals.
- **Do** keep touch targets at 44px on coarse pointers and under 820px.
- **Do** render scraped text only as text nodes and pass links through `safeUrl`.
- **Do** keep fixed layers outside `#smooth-wrapper`, and pause the smoother whenever a dialog is open.
- **Do** play the entrance once per session; honor reduced motion by skipping smoothing and effects.

### Don't:
- **Don't** build white rounded cards in a bento grid; the list is a ruled ledger.
- **Don't** add a second accent hue, or use orange as a second family beside the blaze.
- **Don't** add a second recurring ornament next to the book rule.
- **Don't** rely on hue alone for score tier, stage or fit status.
- **Don't** reintroduce the jeepney palette (route red, sunflower, royal blue) or its sign-shop chrome.
- **Don't** put shadows on resting surfaces.

## Loading
- **Logo reloader** (`components/Loaders.tsx`, `.goblin-loader`): the goblin outline holds still while a solid copy fills it from the bottom, then repeats. A native indeterminate `<progress aria-label>` carries the semantics; the mark is only the picture. Sizes sm (task ticket), md (drawer, page boot), lg. Under reduced motion the fill slows to 6s instead of stopping.
- **Skeletons** (`RouteSkeleton`): route-shaped placeholders (ledger rows, toolbar, pipeline lanes, reading column, settings document) shown until the store's `ready` flag is set, so routes never flash an empty state. The shimmer is a transform on a pseudo-element; reduced motion makes it static. Skeletons are `aria-hidden`; the loader announces the wait.
