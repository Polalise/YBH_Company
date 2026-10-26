---
name: DevSpace Office Mobile Composition Proof
description: Warm miniature-office mobile proof with synthetic sessions and native raster assets.
colors:
  forest: "#123d35"
  cream: "#f7f5ee"
  outer-neutral: "#e9e8e1"
  sage-surface: "#eaeee4"
  count-surface: "#eeeee4"
  selected-surface: "#e8eddf"
  muted-text: "#5c685f"
  active-dot: "#269750"
  waiting-dot: "#a16d12"
  failure-dot: "#ba4232"
  selected-border: "#28704b"
  control-surface: "#e2e7da"
typography:
  body:
    fontFamily: "Pretendard, 'Malgun Gothic', 'Apple SD Gothic Neo', system-ui, sans-serif"
    fontSize: "15px"
    lineHeight: 1.5
  headline:
    fontSize: "27px"
    fontWeight: 750
    lineHeight: 1.3
    letterSpacing: "-.035em"
  employee-name:
    fontSize: "23px"
    lineHeight: 1.25
    letterSpacing: "-.025em"
  task:
    fontSize: "14px"
    lineHeight: 1.4
  location:
    fontSize: "13px"
    lineHeight: 1.5
rounded:
  surface: "12px"
  control: "7px"
  media: "9px"
spacing:
  compact: "4px"
  group: "12px"
  control-gap: "8px"
components:
  mode-selected:
    backgroundColor: "{colors.forest}"
    textColor: "white"
    rounded: "10px"
    height: "44px"
  activity-row:
    backgroundColor: "{colors.sage-surface}"
    rounded: "{rounded.surface}"
    padding: "12px 9px"
  proof-control:
    backgroundColor: "{colors.control-surface}"
    rounded: "{rounded.control}"
    padding: "8px 11px"
    height: "44px"
---

# Design System: Mobile Composition Proof

## Overview

**Creative North Star: "A warm miniature office in your hand"**

Mode: Operate. This scoped system records the implemented `/mobile-proof.html` surface, not the production observer. It merges approved direction 04 employee detail and direction 06 compact timeline: cream surfaces, forest emphasis, cozy animal identity and explicit workrooms. It retains the root product's Korean interface, bright miniature-office world and evidence-before-state principle.

Sessions are explicitly synthetic. The surface fetches its asset catalog, not the production observation database. A workroom represents work purpose through the existing `roomId()` classifier, not measured physical location. Compact and detail modes share the same fixture employee identity.

**Key Characteristics:**

- Cream and forest interface surrounding tactile animal and furniture imagery.
- Compact animated office followed by activity, or two-column employee cards.
- DOM labels for identity, state, workroom and selected-task evidence.
- Persistent synthetic-data disclosure and separate composition controls.

## Colors

Forest organizes selection and navigation; cream and restrained sage surfaces support the imagery.

### Primary

- **Forest:** primary text, selected mode and active bottom navigation.
- **Selected green:** inset employee-selection border.

### Neutral

- **Cream / outer neutral:** mobile page and surrounding desktop canvas.
- **Sage surface / count surface / selected surface:** activity rows, counts and recent-task block.
- **Muted text:** workroom and evidence captions.
- **Control surface:** fixture actions and retry controls.

Green, amber and red accents identify active, confirmation-wait and last-failure counts. Disconnected states use muted gray-green employee labels and dots.

**The Text With State Rule.** A status color accompanies a readable state word. Connection loss changes the headline and state wording.

## Typography

The existing Pretendard and Korean fallback stack serves the entire proof. No new display font is introduced.

Page headlines reduce to (24px) below (350px). Section headings use (23px), recent-activity titles (17px), selected-work headings (16px), task text (14px) and location/state text (13px). Critical task/place/state overrides retain their sizes on narrow screens. Count numerals use tabular figures.

Supporting metadata, provider, timestamps and navigation use implementation sizes of (11–12px). These are not a new body-text standard.

**The Critical Label Rule.** Preserve task and location/state sizes; wrap their content instead of shrinking it.

## Layout

The single-column page has a maximum width of (460px), minimum height of (100dvh), base padding of (22px 18px 104px) and no rendered phone frame. Below (350px), side gutters reduce to (13px). Above (700px), the page receives outer margins and a rounded desktop surround.

First viewport order is header and synthetic-data note, compact/detail switch, state-aware title, office or employee grid, and state counts. The compact office uses aspect ratio (350/300). Name/workroom selectors remain DOM buttons over the canvas. Detail mode uses two equal columns with (12px 10px) gaps. Activity pairs a narrow time column with flexible content.

The fixed bottom navigation shares page width and includes `env(safe-area-inset-bottom)`. Page bottom padding reserves reading space. Office and employee active states derive from mode; task and record actions scroll to their respective section.

**The Same Employee Rule.** Compact name or timeline selection opens that same employee in detail; species, workroom and recent task follow the fixture identity.

## Elevation & Depth

Interface depth is primarily tonal. Employee cards use thin inset borders and a stronger selected border. A soft outer shadow appears only around the desktop-width page.

The compact proof draws existing architecture, a separate shared chair behind the character, generated seated/read/type sprites and a coherent full desk in front. Eligible action poses alternate at (420ms). Pause, reduced motion, disconnect, document hiding and offscreen state stop animation. Zoom affects framing only.

Full desk assets replace rejected paired-layer atlases; those originals remain provenance evidence, not registered runtime layers. Native portraits are composited over separate room backdrops. The catalog records built-in image generation, source hashes, mechanical exports and estimated anchors, and explicitly reports `runtimeIntegrated: false`.

## Shapes

Recurring surfaces have gentle corners, fine dividers and clipped media. Employee images have clipped upper corners inside their card. Portraits and room backdrops remain separate layers. Circular state dots always accompany text.

## Components

### Viewing mode

Two equal controls occupy a muted segmented container. The selected control uses forest and white, with `aria-pressed` state and minimum height (44px).

### Employee cards and selected work

Two-column buttons combine room backdrop, transparent portrait and DOM text. Default and selected cards use inset strokes. Name, provider, state, task and workroom remain distinct. The selected-work block shows that employee's task and file target.

### Compact office and timeline

Three work-purpose stations have DOM name/workroom selectors and labeled zoom actions. The timeline combines time, animal thumbnail, work and location. Failure adds a red event marker and title while retaining written meaning.

### Navigation and fixture controls

Bottom navigation uses the existing Lucide family with visible labels. Keyboard focus uses a (3px) outline with (3px) offset. Disclosed composition tools cover pause, disconnect, workroom change, empty state and reset; they do not execute real work.

### Loading and empty states

Catalog errors expose retry. Loading and empty states provide readable messages. Empty and disconnected headlines precede the active-count headline. The synthetic-data note remains visible.

## Do's and Don'ts

### Do:

- **Do** retain the synthetic-data label and separate proof URL.
- **Do** preserve employee identity across compact selection, detail and task evidence.
- **Do** keep state and workroom labels in DOM text.
- **Do** stop animation for pause, reduced motion, disconnect, hidden and offscreen states.
- **Do** preserve actual native-source and export provenance.

### Don't:

- **Don't** present fixture activity as live production observation.
- **Don't** infer physical location, private thinking or process survival from these visuals.
- **Don't** treat the four-fix ship review as approval of production integration, calibrated production seating, full connected-floor fidelity or actual-phone performance.
- **Don't** change the root design system from this scoped proof.

Not canonized: production seating, full connected-floor fidelity and real-device performance remain unproven. The inherited system-font fallback and small metadata are implementation context, not new display-font or body-size standards. The review's ship disposition covers the four scored proof corrections only.
