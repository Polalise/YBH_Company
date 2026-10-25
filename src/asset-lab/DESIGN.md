---
name: DevSpace Office Asset Lab
description: Scoped Korean workbench for static character, space, and furniture-use asset tests.
colors:
  workspace: "#eef2f6"
  panel: "#ffffff"
  ink: "#243243"
  muted: "#596879"
  line: "#d5dde6"
  accent: "#336ab1"
  hover: "#edf3fa"
  selected: "#e4edf8"
  selected-ink: "#173f70"
  selected-line: "#7b9ac3"
  action-hover: "#285d9d"
  focus: "#6598d9"
  warning: "#fff3dc"
  warning-ink: "#74501e"
typography:
  headline:
    fontFamily: "Pretendard, 'Malgun Gothic', system-ui, sans-serif"
    fontSize: "27px"
    lineHeight: 1.25
    letterSpacing: "-0.03em"
  title:
    fontSize: "15px"
    lineHeight: 1.6
  body:
    fontSize: "14px"
    lineHeight: 1.6
  label:
    fontSize: "13px"
    lineHeight: 1.6
  metadata:
    fontSize: "12px"
    lineHeight: 1.6
  code:
    fontFamily: "Consolas, monospace"
    fontSize: "12px"
    lineHeight: 1.7
rounded:
  control: "6px"
spacing:
  related: "10px"
  field-gap: "14px"
  compact: "12px"
  mobile-gutter: "16px"
  panel-inset: "20px"
components:
  button:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "8px 13px"
  button-selected:
    backgroundColor: "{colors.selected}"
    textColor: "{colors.selected-ink}"
    rounded: "{rounded.control}"
    padding: "8px 13px"
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.panel}"
    rounded: "{rounded.control}"
    padding: "8px 13px"
  select:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "8px 13px"
  caution:
    backgroundColor: "{colors.warning}"
    textColor: "{colors.warning-ink}"
    rounded: "{rounded.control}"
    padding: "12px"
---

# Design System: DevSpace Office Asset Lab

## Overview

**Creative North Star: "작은 구현 단위를 살피는 밝은 검증 작업대"**

This record applies only to `src/asset-lab`, whose scoped app root inherits the product and visual identity in the repository's `PRODUCT.md` and `DESIGN.md`. Quiet cool blue-gray Korean controls frame warm matte image assets. The implemented source is `AssetLab.tsx` and `asset-lab.css`; `src/office` supplies the shared asset loader, geometry, and renderer.

Three independent tests cover character, space, and furniture use. Choose a case, inspect scale, direction, depth and load failures, then compare the static fixture. Native controls, a real Canvas, matching character selection, and an inspector expose the current state. This is fixed example data and static SE-specific read/type composition, not real session evidence. The finish review disposition is **ship at implementation-lab scope only**; it does not complete production seating or all P0–P2 conditions. General furniture matte, collision, movement, and monitor-back work remain pending. No concept roll or approved page composition was required for this precise extension.

**Key Characteristics:**
- Restrained Korean workbench with real miniature image assets.
- Three independent test cases with visible scale and load status.
- One selected example character shared by Canvas, buttons, and inspector.
- Static rendering with narrow-screen inner horizontal panning.
- Explicit fixture and evidence limits alongside the controls.

## Colors

The local palette inherits the cool workbench identity, with functional selection and warning tones.

### Primary
- **Workbench Blue** (`accent`): primary loading audit and native checkbox accent.
- **Selected Mist / Deep Selection Ink** (`selected`, `selected-ink`): pressed case, placement, and character buttons; the selected border reinforces the state.
- **Action Blue** (`action-hover`): primary-button hover and the return link.

### Neutral
- **Cool Workspace / White Panel** (`workspace`, `panel`): page and workbench/control surfaces.
- **Slate Ink / Secondary Slate** (`ink`, `muted`): content and supporting inspection text.
- **Fine Divider** (`line`): controls, workbench boundary, and inspector fact rows.
- **Quiet Hover** (`hover`): secondary-button feedback.
- **Focus Blue** (`focus`): visible focus for native controls and the scrollable stage.
- **Caution Paper / Caution Ink** (`warning`, `warning-ink`): fixture limitations and asset-loading errors, paired with text.

**The Written Status Rule.** Preserve readable loading, missing-asset, and scope wording; color alone never establishes a successful asset or a real session outcome.

## Typography

The local Korean sans-serif stack is shared by the workbench and native controls. There is no separate display face. The headline is compact, with a smaller (24px) narrow-screen override. Section titles, body copy, field labels, and metadata step down through the frontmatter roles. Essential prose stays body-sized; paragraph and narrow inspector reading width is capped at (70ch).

Consolas identifies asset keys and wraps long strings anywhere. Inspector measurements and audit counts use tabular numerals. Headings use the browser's inherited bold treatment; the lab does not define an additional weight scale.

## Layout

The page is centered with a maximum width of (1480px) and outer padding of (30px). Desktop uses a flexible workbench plus a (290px) inspector with a (24px) gap. Case controls precede the grid; controls wrap inside the workbench. Repeated insets use the panel and mobile spacing tokens.

At (1000px) and below, the inspector follows the stage in one column. At (600px) and below, page padding becomes (18px 16px), the heading stacks, case buttons share available width, and workbench insets tighten. Stage contents retain their selected unit (48px or 64px) and zoom (100% or 200%). The Canvas is not squeezed to viewport width: its focusable inner region scrolls horizontally, with a visible pan hint and initial centering when stage width, case, or zoom changes. The page itself remains within the viewport.

**The Preserve Unit Rule.** Narrow layouts pan within the stage rather than silently changing the selected CSS unit or zoom.

## Elevation & Depth

Workbench chrome is flat: white surfaces, thin borders, and separators, without UI shadows or animation. Spatial depth belongs to the image assets and Canvas projection, whose floor axes are (±30°). An optional dark stage is a contrast inspection tool, not a replacement product theme. Anchor/projection guides are explicitly switched on for inspection.

## Shapes

Native buttons, selects, and caution boxes share gently curved control corners. The main workbench has a larger enclosing corner (10px), clipping its internal surfaces. Checkboxes retain their native form. The scene uses the source asset silhouettes rather than replacing them with UI geometry.

## Components

### Buttons and Case Navigation

Neutral buttons use white fill, divider strokes, and a minimum height of (44px). Hover adds the quiet blue tint. Pressed case, placement, and character buttons expose `aria-pressed` and use the selected fill, ink, and border together. The audit action uses solid blue and white text; while auditing it is disabled with reduced opacity (0.6) and a wait cursor. Focus is a (3px) blue outline offset (3px).

### Inputs / Fields

Native labeled selects control room or pose/direction, image resolution, unit, and zoom. Checkboxes expose contrast background, guides, occlusion, and missing-image tests. A shared visible focus treatment applies; the occlusion checkbox is disabled outside the seated fixture. Keep labels visible instead of relying on placeholders.

### Workbench and Canvas

The white workbench groups controls, purpose text, Canvas, view options, and a keyboard-operable character roster. The roster offers the same example characters as Canvas picking. Selection updates the inspector's example name and asset key. Loading temporarily hides Canvas and shows a status message. The inner stage has an inset focus outline to preserve the boundary while panning.

### Inspector, Caution, and Loading Errors

Facts use two columns (72px label plus flexible value), tabular measurements, and row separators. A full-width desktop audit button becomes intrinsic-width in the stacked layout. Missing-image injection affects only the first current-scene asset; the whole-catalog audit uses normal paths. Errors show an alert, failed asset keys, and error text. A recovery button resets the injection and reloads normal assets. Cautions and the boundary note remain near the tests they qualify.

## Do's and Don'ts

### Do:
- **Do** retain the quiet inherited workbench and warm matte image assets.
- **Do** keep case, scale, selected example, loading count, and missing count inspectable.
- **Do** pair Canvas selection with keyboard-operable character buttons and matching inspector identity.
- **Do** preserve chosen units through inner horizontal panning on narrow screens.
- **Do** label fixed example data and static SE-specific read/type composition beside the fixture.

### Don't:
- **Don't** present example characters or static poses as real session evidence.
- **Don't** treat the implementation-lab ship disposition as completion of production seating or all P0–P2 conditions.
- **Don't** promote image-specific offsets or split boundaries into general furniture rules.
- **Don't** mark development monitor orientation or hand/keyboard contacts as passed; monitor-back assets and further contact review remain pending.
- **Don't** imply general furniture matte, collision, movement, or continuous animation are complete.
