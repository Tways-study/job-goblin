---
name: Job Goblin
description: Hunts the listings. You click Submit. A goblin's burrow terminal for a daily job-triage list.
colors:
  burrow-black: "#0a0e0a"
  burrow-black-2: "#131a13"
  burrow-plate: "#0e140e"
  console-ink: "#e6efe0"
  moss-grey: "#8d9e89"
  burrow-hairline: "#243024"
  burrow-edge: "#5c7157"
  lime-wash: "#1b2410"
  acid-lime: "#b6ff3c"
  on-lime: "#0a0e0a"
  warn-amber: "#f0b45a"
  fault-red: "#ff7b6b"
  on-fault: "#1a0805"
  daylight-ground: "#f3f6ee"
  daylight-ground-2: "#e6ecdf"
  daylight-plate: "#fbfdf8"
  daylight-ink: "#0b140b"
  daylight-grey: "#4a5a47"
  daylight-hairline: "#cbd5c2"
  daylight-edge: "#6f8269"
  daylight-wash: "#e9f5c4"
  lime-text-daylight: "#3a6b00"
  go-paint-daylight: "#4d8a00"
  warn-ochre-daylight: "#8a5200"
  fault-red-daylight: "#b3261e"
typography:
  display:
    fontFamily: "Geist Mono Variable, ui-monospace, SF Mono, Menlo, Consolas, monospace"
    fontSize: "clamp(2rem, 4.4vw, 3.9rem)"
    fontWeight: 500
    lineHeight: 1.08
    letterSpacing: "-0.04em"
  headline:
    fontFamily: "Geist Mono Variable, ui-monospace, SF Mono, Menlo, Consolas, monospace"
    fontSize: "clamp(26px, 2.6vw, 36px)"
    fontWeight: 600
    lineHeight: 1.1
    letterSpacing: "-0.035em"
  title:
    fontFamily: "Geist Mono Variable, ui-monospace, SF Mono, Menlo, Consolas, monospace"
    fontSize: "15.5px"
    fontWeight: 560
    lineHeight: 1.35
    letterSpacing: "-0.015em"
  body:
    fontFamily: "Archivo Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.5
    fontVariation: "font-stretch: 94%"
  label:
    fontFamily: "Geist Mono Variable, ui-monospace, SF Mono, Menlo, Consolas, monospace"
    fontSize: "11px"
    fontWeight: 650
    letterSpacing: "0.02em"
  numeral:
    fontFamily: "Geist Mono Variable, ui-monospace, SF Mono, Menlo, Consolas, monospace"
    fontSize: "22px"
    fontWeight: 600
    lineHeight: 1
    letterSpacing: "-0.02em"
    fontFeature: "tabular-nums lining-nums"
  site-display:
    fontFamily: "Geist Mono, ui-monospace, SF Mono, Menlo, monospace"
    fontSize: "clamp(2.3rem, 5.4vw, 4.6rem)"
    fontWeight: 600
    lineHeight: 1.03
    letterSpacing: "-0.04em"
  site-lede:
    fontFamily: "Archivo, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(1rem, 1.3vw, 1.1875rem)"
    fontWeight: 400
    lineHeight: 1.55
  site-small:
    fontFamily: "Geist Mono, ui-monospace, SF Mono, Menlo, monospace"
    fontSize: "0.75rem"
    fontWeight: 600
rounded:
  nav: "2px"
  tag: "3px"
  control: "4px"
  plate: "2px"
spacing:
  xs: "6px"
  sm: "12px"
  md: "18px"
  lg: "28px"
  xl: "52px"
components:
  button-primary:
    backgroundColor: "{colors.acid-lime}"
    textColor: "{colors.on-lime}"
    rounded: "{rounded.control}"
    padding: "0 16px"
    height: "40px"
  button-secondary:
    backgroundColor: "transparent"
    textColor: "{colors.console-ink}"
    rounded: "{rounded.control}"
    padding: "0 16px"
    height: "40px"
  button-secondary-hover:
    backgroundColor: "{colors.burrow-black-2}"
  button-ink:
    backgroundColor: "{colors.console-ink}"
    textColor: "{colors.burrow-black}"
    rounded: "{rounded.control}"
    padding: "0 16px"
    height: "40px"
  input:
    backgroundColor: "{colors.burrow-plate}"
    textColor: "{colors.console-ink}"
    rounded: "{rounded.control}"
    padding: "9px 13px"
    height: "42px"
  tag:
    backgroundColor: "transparent"
    textColor: "{colors.console-ink}"
    typography: "{typography.label}"
    rounded: "{rounded.tag}"
    padding: "0 8px"
    height: "24px"
  tag-hot:
    backgroundColor: "{colors.console-ink}"
    textColor: "{colors.burrow-black}"
  tag-alert:
    backgroundColor: "{colors.fault-red}"
    textColor: "{colors.on-fault}"
  nav-item:
    backgroundColor: "transparent"
    textColor: "{colors.console-ink}"
    rounded: "{rounded.nav}"
    padding: "0 14px 0 12px"
    height: "44px"
  nav-item-current:
    backgroundColor: "{colors.acid-lime}"
    textColor: "{colors.on-lime}"
  next-plate:
    backgroundColor: "{colors.burrow-plate}"
    textColor: "{colors.console-ink}"
    rounded: "{rounded.plate}"
    padding: "22px"
  tally:
    textColor: "{colors.console-ink}"
    typography: "{typography.numeral}"
    width: "52px"
  tally-top:
    textColor: "{colors.acid-lime}"
---

# Design System: Job Goblin

## Overview

**Creative North Star: "The Goblin Terminal"**

The app is a goblin's burrow console: a green-black ground, hairline grid rules, monospaced display type, and one acid-lime paint. Every posting is a line in a ranked ledger you scan with j/k, open, save, prepare and track. The tagline stays: Hunts the listings, you click Submit. Dark is the native theme; the light theme is the daylight console, the same console read in a bright room, and follows the system `prefers-color-scheme`.

Structure comes from 1px rules, not boxes. Nothing casts a shadow at rest and corners are nearly square (2 to 4px). Lime is a fill under dark ink or, as text, a ground-specific form; errors are a separate red and never lime. Scores are ten-cell gauges under a mono numeral, the nav is a mono list whose current page is lime-filled, and the empty state is a shell prompt with a waiting caret. The audience is a student triaging daily, so density and scannability beat spectacle.

The system refuses white rounded cards in a bento grid, and it refuses the earlier paper-and-serif field guide and the loud painted jeepney sign shop. The one authored flourish is a once-per-session entrance (headline wipes on, rows settle, score marks stamp in).

**Key Characteristics:**
- Green-black ground (#0a0e0a), console ink (#e6efe0), hairline rules, flat at rest
- One paint, acid lime (#b6ff3c), always under dark ink as a fill; text form #3a6b00 on the daylight theme
- Geist Mono display and labels over narrowed Archivo body
- Ten-cell score gauges; stage carried by rule form; blinking caret as the cursor motif
- Hairline with registration ticks is the only recurring ornament

## Colors

A near-monochrome green-black console with a single acid-lime paint. All values are `light-dark()` pairs on `:root`; dark is first.

### Primary
- **Acid Lime** (#b6ff3c, both themes): the one paint. Fills only, always with On-Lime text (#0a0e0a, fixed in both themes). Current nav item, primary button, pressed toggle, offer stage, task ticket, next-plate tab, the headline caret, empty-state caret, text selection, skeleton shimmer tint.
- **Lime Text** (#b6ff3c on dark, #3a6b00 on daylight): the readable text form of lime. Headline emphasis, top-tier score numeral and ticks, link hover, list markers, the input caret. Never use the fill value as text on daylight.

### Secondary
- **Go Paint** (#b6ff3c dark, #4d8a00 daylight; text form #3a6b00 daylight): positive state only: have-bars, fit bars, up deltas, bullet checks, the connected lamp, toast icon.
- **Warn Amber** (#f0b45a dark, #8a5200 daylight): caution text on fair or limited fit labels.

### Tertiary
- **Fault Red** (#ff7b6b dark, #b3261e daylight; text on it #1a0805 dark, #ffffff daylight): the separate error color. Alert tag, error toast, run and form errors, down deltas. Lime is never an error.

### Neutral
- **Burrow Black** (#0a0e0a / daylight #f3f6ee): page ground.
- **Burrow Black 2** (#131a13 / #e6ecdf): rail ground, hover rows, quiet-button hover, skeletons.
- **Burrow Plate** (#0e140e / #fbfdf8): inputs, next plate, description box, bar tracks.
- **Console Ink** (#e6efe0 / #0b140b): text and the heavy rules; the ink-filled tag, toast and segmented-pressed state.
- **Moss Grey** (#8d9e89 / #4a5a47): secondary text and placeholders.
- **Hairline** (#243024 / #cbd5c2): 1px row separators and lane dividers.
- **Edge** (#5c7157 / #6f8269): control borders, rail edge, bar outlines.
- **Lime Wash** (#1b2410 / #e9f5c4): warn tags, drop-zone and drag-over lanes, the landed-row flash, keyboard-focus row background.

### Named Rules
**The Paint Under Ink Rule.** Lime is a fill carrying #0a0e0a text. When lime is text, use #b6ff3c on the dark ground and #3a6b00 on the daylight ground.

**The Separate Red Rule.** Errors and destructive states use Fault Red, never lime and never a lime-adjacent green. Go and error are different hues so neither relies on color alone: bars carry labels, gaps carry hatching.

**The Rationed Paint Rule (aspiration, see drift).** Lime should mark what matters now: the current page, the one primary action, the top score, the next plate. The shipped build uses it in more places than that; do not add further uses.

## Typography

**Display Font:** Geist Mono Variable (with ui-monospace, SF Mono, Menlo, Consolas, monospace)
**Body Font:** Archivo Variable (with ui-sans-serif, system-ui, sans-serif), width axis at 94%
**Label/Mono Font:** Geist Mono for tags, buttons, nav, kbd, stage labels, toasts

**Character:** A monospaced terminal voice for everything you read as a name, number or command, set against a narrowed grotesque for running prose. Display type is tightly tracked (-0.03 to -0.04em).

### Hierarchy
- **Display** (500, clamp(2rem, 4.4vw, 3.9rem), 1.08, -0.04em): the Today headline only, max 20ch, with the count in lime 600 and a blinking lime bar after it. Reading views use chapter titles at clamp(1.5rem, 2.4vw, 2rem), opening chapter up to 3.4rem.
- **Headline** (600, clamp(26px, 2.6vw, 36px), 1.1): page title in the top bar.
- **Title** (560 to 600, 13.5 to 28px): row titles 15.5px, section and plate titles 17px, drawer title clamp(21px, 2.2vw, 28px), lane head 13px, entry title 13.5px, modal title 21px.
- **Body** (400, 15px, 1.5; Archivo at 94% width): running text; reading prose caps at 62 to 68ch; lede is Archivo clamp(16px, 1.3vw, 18px)/1.65.
- **Label** (560 to 650, 11 to 13px, Geist Mono): tags 11px uppercase at 0.02em, buttons 13px, nav 14px, stage labels 12.5px.
- **Numeral** (600 mono, tabular and lining; 22px in rows, 28px top tier, 52 to 56px large, funnel counts 32px, fare-strip facts 17px).

### Named Rules
**The Mono Names Rule.** Mono for things read as names, numbers or commands (titles, scores, buttons, nav); Archivo for prose. Figures in lists are always tabular.

### Web: landing page and scroll film (`site/`)
Same palette and faces, served as plain `Geist Mono` and `Archivo` (static woff2 in `site/fonts/`), sizes in rem so browser font settings apply. Steps: display clamp(2.3rem, 5.4vw, 4.6rem) at -0.04em (the film's hero count alone goes to 9rem as a single numeral), large 1.7 to 3rem, medium 1.3 to 1.9rem, lede 1 to 1.1875rem, line 0.9375 to 1.125rem, UI labels 0.75 to 0.9375rem, code 0.84rem. Tracking never goes below -0.04em. The film is dark only (`color-scheme: dark`); its canvas colours are the same tokens as the CSS.

## Layout

A 232px rail fixed at left, main column offset by it and padded `clamp(18px, 3.4vw, 56px)`; content caps at 1240px, reading views (Insights, About) at 880px. Today is a two-column grid: ledger on the left, a 330px side column (next plate, pipeline) on the right, 52px apart. Spacing rhythm is loose 6 / 12 / 18 / 28 / 52px; sections are separated by rules and generous top padding, not boxes.

Ledger rows are a four-column grid: 56px score gauge, flexible title block, tags, and a 150px end column with source and actions. Profile is a settings document: 240px label column beside a 680px body. Pipeline lanes scroll horizontally in 168px minimum columns with scroll-snap.

Responsive: at 1100px Today and ledger rows collapse to one column and the side column moves under the next plate. At 820px the rail becomes a bottom bar with the goblin mark perched on its top edge and `--rail` goes to 0. At 640px the fare strip becomes a two-column grid. On coarse pointers and under 820px every control is 44px tall and inputs are 16px.

Fixed layers (rail, toasts, task ticket, skip link) sit outside `#smooth-wrapper`; only `#smooth-content` scrolls through ScrollSmoother (smooth 1.2, effects on, off under reduced motion). Native modal dialogs pause the smoother while open.

### Named Rules
**The Outside the Wrapper Rule.** Anything position-fixed lives outside `#smooth-wrapper`, or the smoother will drag it.

## Elevation & Depth

Flat. Depth is carried by rules and tonal steps (ground, ground 2, plate) plus a translucent ink scrim behind dialogs (55% ink mixed). Drawers and modals are separated by a 1px edge border. The terminal-voice layer sets toast and ticket shadows to none; state is shown by background change (hover row, wash flash with inset ink outline) and a 1px press on buttons.

### Named Rules
**The Flat Console Rule.** Surfaces are flat at rest. A shadow is not part of this system's vocabulary.

## Shapes

Near-square. Nav items and plates 2px, tags 3px, controls and modals 4px; the gauge-bearing mono monogram box is 2px. Borders are 1px edge on controls, 1px hairline between rows, 1px line to open a list. Focus is a 2px outline (lime on dark, ink on daylight) at 2px offset.

The one ornament is a 9px hairline with registration ticks at both ends, under page titles and across the top of drawers and modals.

**Stage is carried by rule form, never hue alone.** Saved is a solid hairline, prepared dashed, submitted heavy, interview double, offer a lime fill, rejected struck through or dotted and muted. The same grammar marks lane heads and the Today pipeline tabs, whose height grows with the count.

## Components

### Buttons
- **Shape:** 4px corners, 1px edge border, 40px tall (34 small, 30 extra small, 44 on coarse pointers), 16px side padding, Geist Mono 13px at 560.
- **Primary (lime):** acid-lime fill, #0a0e0a text and lime border; hover mixes toward white. One per screen.
- **Secondary:** transparent with edge outline; hover fills Burrow Black 2.
- **Ink:** console-ink fill with ground-colored text.
- **Quiet / icon:** borderless, hover fill only; icon button 40px square.
- **Press / busy:** 1px downward press; busy and disabled at 55% opacity.

### Tags and chips
- 24px tall, 3px corners, 1px ink border, 11px mono uppercase. Hot is ink-filled, warn is lime wash, alert is fault-red filled. Input chips drop the uppercase and carry an 18px remove target.

### Score gauge (signature)
- **Form:** a mono numeral over ten ticks; the lit ticks are masked to the score, the rest stay as 20% stubs. 52px wide in rows, 40px in lane entries, 96px large in the drawer. Unscored shows a dash over a dotted line.
- **Tiers:** below 40 low (muted, 400); 40 up to the minimum score mid (500); minimum up to 80 good (650); 80 and above top (700, 28px, lime text and ticks). Weight and size step with tier, so color is never the only signal. Exposed as `role="img"` with an "out of 100" label.
- **Entrance:** marks stamp in (scale 1.4 to 1, slight rotation, fade) with a short stagger.

### Ledger rows and lanes
- **Row:** 12px vertical padding, 1px hairline below, 1px line above the list. Title is mono 15.5px, two-line clamp; company and source are muted. Hover fills Burrow Black 2; the whole row is one stretched open button. A changed row flashes lime wash with an ink inset for 1.2s.
- **Lane (Pipeline):** hairline-divided columns whose head carries a rule in the stage's form; entries are draggable with a select fallback.

### Inputs / Fields
- 42px tall, 1px edge stroke, 4px corners, plate fill, placeholder in Moss Grey, lime caret. Search shows a leading icon and a kbd hint.
- **Focus:** 2px outline at 1px offset; the tag-input wrapper takes the ring on focus-within.
- **Segmented and toggle:** edge-bordered; pressed segment fills ink, pressed toggle fills lime.

### Navigation
- **Rail:** mono list, 44px items, 2px corners, 1px transparent border; hover shows ground fill and hairline; the current page fills lime with dark text at weight 650. Counts are tabular at the right edge. Under 820px it is a bottom bar of equal tabs with a goblin-mark tab above it.
- **Pipeline on Today:** each stage is a row whose minimum height is 44px plus 12px per item (capped at 6), with a square-ended tab at left in the stage's rule form; an empty stage is a dashed outline and muted.

### Next plate
- A 1px edge plate with 22px padding and a 2px corner, one 44px lime tab hanging off its top edge, a 17px mono title and a single action. The one place lime says "do this next".

### Drawers and modals
- Native `<dialog>`: job and outreach drawers slide in from the right (700px, 1px edge left border, 0.32s translate); report and new-outreach modals are centered 580px with a 1px edge border and 4px corners. Both open under the tick hairline, dismiss by Esc or outside press, and pause ScrollSmoother. Transitions are opt-in under no-preference motion.

### Toasts and task ticket
- Ink toasts (fault-red for errors) bottom right, a lime ticket bottom left for running tasks; both rise in 0.35s, no shadow, fixed outside the wrapper.

### Empty state
- The goblin mark peeks over a 3px ink baseline once (back-out rise, then a short wobble, skipped under reduced motion) above a mono title, then a muted prompt line `goblin@burrow:~$` with a lime blinking caret. The prompt is decorative and `aria-hidden`; the blink only runs under no-preference motion.

## Do's and Don'ts

### Do:
- **Do** set lime fills with #0a0e0a text; use #b6ff3c as text on dark and #3a6b00 as text on daylight.
- **Do** use Fault Red (#ff7b6b dark, #b3261e daylight) for every error state.
- **Do** carry tier, stage and fit with weight, size, rule form or hatching as well as color.
- **Do** open lists with a 1px line and separate rows with a 1px hairline (#243024 dark, #cbd5c2 daylight).
- **Do** keep corners at 2 to 4px: 4px controls and modals, 3px tags, 2px nav and plates.
- **Do** keep touch targets at 44px on coarse pointers and under 820px.
- **Do** render scraped text only as text nodes and pass links through `safeUrl`.
- **Do** keep fixed layers outside `#smooth-wrapper` and pause the smoother whenever a dialog is open.
- **Do** play the entrance once per session; under reduced motion skip smoothing, effects and caret blink, and slow the logo loader fill to 6s rather than stopping it.

### Don't:
- **Don't** build white rounded cards in a bento grid; the list is a ruled ledger.
- **Don't** add a second accent hue; go state reuses the lime family and errors use the separate red.
- **Don't** add a second recurring ornament next to the tick hairline.
- **Don't** rely on hue alone for score tier, stage or fit status.
- **Don't** reintroduce the paper-and-serif field guide (Newsreader, trail-blaze orange) or the jeepney sign-shop palette.
- **Don't** put shadows on resting surfaces.
- **Don't** use lime as an error or warning color.

## Loading

- **Logo reloader** (`components/Loaders.tsx`, `.goblin-loader`): the goblin outline holds still at 20% while a solid copy, drawn in the current text color, fills it from the bottom over 1.6s, holds, fades and repeats. A native indeterminate `<progress aria-label>` carries the semantics; the mark is only the picture. Sizes sm 26px (task ticket), md 52px (drawer, page boot), lg 84px. Under reduced motion the fill slows to 6s instead of stopping.
- **Skeletons** (`RouteSkeleton`): route-shaped placeholders (ledger rows, toolbar, pipeline lanes, reading column, settings document) shown until the store's `ready` flag is set, so routes never flash an empty state. Blocks are 2px-cornered Burrow Black 2 with a 1px line outline; the shimmer is a transform on a pseudo-element tinted with 14% lime, and reduced motion makes it static. Skeletons are `aria-hidden`; the loader announces the wait.

## Drift from the direction contract

The contract at `.impeccable/surfaces/frontend-src-app-tsx.md` was rewritten for this build and matches it. Open items:
- **Paint use:** lime is used on the current nav item, primary button, pressed toggle, headline count and caret, top tally, next-plate tab, ticket, selection and shimmer, which is more than a handful per screen. No rule rations it.
- **Stale source text:** CSS comments and `ScoreDisc.tsx` still say "serif", "orange" and "blaze"; class names `.btn-red`, `.text-red`, `--blaze`, `--color-red` and `.fare-strip`, `.route-stop`, `.next-stop` are legacy names for lime and terminal parts. Earlier rules above "terminal voice" in `styles.css` are overridden by it, so the effective values are the later ones recorded here.
- **Small type:** tags are 11px and the prompt 12.5px; they pass contrast but sit below the 12px comfort floor for tags.
