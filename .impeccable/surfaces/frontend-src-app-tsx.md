---
version: 2
slug: "frontend-src-app-tsx"
primary_target: "frontend/src/App.tsx"
related_targets: []
---

## Scope
The whole Job Goblin GUI (React app in frontend/, built into job_goblin/web/). Visitor mode: Operate. Primary surface: Today + Jobs triage. Replaces the Jeepney Sign Shop world (archived at .impeccable/archive/jeepney/).

## Audience and task
The student, daily, triaging a ranked list of scored jobs; occasionally shown to recruiters as a portfolio piece. Task: scan, open, save, prepare, track. Constraints: never auto-submit, untrusted text rendered as text, local-only, 44px touch targets, WCAG AA, full-page GSAP ScrollSmoother that must not break keyboard triage or dialogs.

## Direction contract
THESIS: The tagline is "Hunts the listings", so the app is a trapper's field guide: every posting is a specimen entry you sight, judge and log. Refuses white rounded cards in a bento grid and refuses the loud painted look it replaces; the list is a ruled ledger.

OWN-WORLD: Pale lichen paper with forest ink and hairline rules; no card chrome, no shadows. One loud paint, trail-blaze orange, used about four times per screen (the primary action, the top-score mark, the count in the headline, the active filter). Display is a sturdy specimen serif (Newsreader, optical size) up to 6rem; labels and rows are Archivo narrowed, tabular figures. Scores are tally marks: the numeral in serif and ten ticks filled to the score. The nav is an index rail of fore-edge tabs; the active tab is ink. Goblin mark sits on the rail in forest ink.

STORY: The student sees how many roles fit, which entry is next, and the ranked ledger; they believe the scores because reasons are one click away; they move down the ledger with j/k, open, save, prepare, and press Submit themselves.

FIRST VIEWPORT: Left: index rail with goblin mark and chapter tabs. Top: serif headline "7 roles fit you well." (the 7 in blaze), facts as a quiet inline strip. Below, two columns: the ranked ledger (tally mark left, title/company/chips, source and age right) ~65%; right ~35% a ruled "next" plate with the one action, and under it the pipeline as a tab rail whose tab height is proportional to the count in each stage. Primary actions sit top-right.

FORM: Hunter's field guide, assigned from the direction roll (seed key 34428ba3, candidate 7). Raises: one accent only, used sparingly (monochrome canon); pipeline tab rail with height proportional to extent (acetate manual); score magnitude carried by mark length (labanotation). Signature interaction: score marks stamp in on entrance and the headline wipes on left to right; ScrollSmoother with gentle lag on the masthead.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, and DESIGN.md.

## Unresolved
None.
