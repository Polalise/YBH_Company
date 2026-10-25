---
name: DevSpace Office Runtime
description: Warm raster library and stable animal identities inside the existing observation workbench.
colors:
  accent: "#336ab1"
  ink: "#243243"
  muted: "#596879"
  line: "#e1e7ed"
  panel: "#ffffff"
  navigation: "#f8fafc"
  warning-fill: "#fff3dc"
  warning-ink: "#74501e"
typography:
  body:
    fontFamily: "Pretendard, 'Malgun Gothic', 'Apple SD Gothic Neo', system-ui, sans-serif"
    fontSize: "12px"
    lineHeight: 1.6
  guide-title:
    fontFamily: "Pretendard, 'Malgun Gothic', 'Apple SD Gothic Neo', system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 600
    lineHeight: 1.6
rounded:
  control: "5px"
  room-marker: "4px"
spacing:
  related: "12px"
  section: "16px"
components:
  selection-caption:
    textColor: "{colors.muted}"
    typography: "{typography.body}"
    padding: "0 16px 12px"
  asset-note:
    backgroundColor: "{colors.navigation}"
    textColor: "{colors.muted}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    padding: "9px 12px"
  asset-warning:
    backgroundColor: "{colors.warning-fill}"
    textColor: "{colors.warning-ink}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    padding: "9px 12px"
  retry-button:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.warning-ink}"
    rounded: "{rounded.control}"
    padding: "7px 10px"
---

# Design System: DevSpace Office Runtime

## Overview

**Creative North Star: "밝은 아이소메트릭 사무실 관찰기"**

This scoped extension preserves the root workbench's calm blue-gray shell. The library adds warm cream walls, an oak floor, softly shaded furniture, and small animal figures through raster assets. The other room identities and the Korean evidence interface retain their existing authority in the root DESIGN.md.

The visible cast derives only from actual session records. A miniature is a spatial way to inspect those records; its appearance and animation do not supply evidence of attendance, execution, reasoning, or task completion.

**Key Characteristics:**
- Warm raster materials within restrained operational chrome.
- Shared 30-degree isometric projection and grounded sprite pivots.
- Stable cat, dog, bear, and rabbit identities keyed by session ID.
- DOM captions and room guidance remain readable outside Canvas.
- Explicit loading, degraded assets, and manual retry states.

## Colors

The shell keeps the incumbent cool neutrals and blue selection; cream, oak, and furniture colors remain authored raster materials rather than new shell tokens.

### Primary
- **Workbench Blue** (`accent`): selected actor grounding ring and observed-processing dots.

### Neutral
- **Slate Ink / Supporting Slate** (`ink`, `muted`): room guidance and selected-session caption.
- **Fine Divider** (`line`): numbered guide markers.
- **White Panel / Navigation Mist** (`panel`, `navigation`): marker, retry control, and loading notice.
- **Quiet Amber** (`warning-fill`, `warning-ink`): degraded asset notice, with explicit text and retry.

**The Evidence Color Rule.** Color accompanies a written state; an animal species or recent-activity signal does not establish role, attendance, or successful work.

## Typography

The Korean UI inherits the root sans-serif stack. Supporting guidance and selection captions use the compact body role; guide room names use the stronger guide-title role. Keep essential session identity and activity in DOM text beneath the canvas, with wrapping for narrow widths. Do not scale this text with the isometric projection.

## Layout

The library uses the shared 30-degree projection, a warm floor diamond, two cream cutaway walls, a low bookcase, plant, reading desk, chair, lamp, and open book. Asset pivots and bounds register the furniture and standing figures to the same floor. Keep silhouettes and contact points visible; preserve species-compatible head scale when exporting assets rather than forcing identical total-height boxes.

The focused library fits the whole room to available width with no forced canvas minimum width. Its canvas is (500px) tall on larger viewports and (360px) at widths up to (680px). The room guide remains below the scene, using three, two, then one column at the inherited (900px / 420px) breakpoints.

**The Selected Record Rule.** The focused library shows at most four eligible actual session records, ordered by stable ID, with a selected eligible record retained when it falls outside the first four. Empty input stays empty.

## Elevation & Depth

The raster library carries its own warm material shading. Depth comes from the isometric floor, cutaway walls, furniture overlap, and actor grounding ellipses. Actors paint in floor-depth order. The blue selection ellipse remains a floor marker; readable identity text belongs below the canvas. Surrounding panels keep the root system's restrained separators.

## Shapes

Preserve the source assets' soft silhouettes and material texture. Character ears, faces, and body proportions remain species-specific. Scale and position the registered sprite as a whole; retain original source images separately from normalized exports. Existing modest rounded controls and numbered guide markers continue the workbench language.

## Components

### Runtime Actors

Cat, dog, bear, and rabbit share the standing southeast asset contract. Species derives deterministically from session ID, independent of list position, tool, provider, or room. Reordering and selecting records must not change species. These are static standing images: position interpolation and subtle motion do not imply a walking cycle, seated pose, or observed runtime behavior. Keep reduced-motion behavior and offscreen/hidden rendering suspension.

### Library Room

Use the versioned runtime asset catalog and atlas loader. Load resolution appropriate to display density. The library room is a coherent raster assembly; when required architecture cannot load, retain the existing vector fallback. A missing character keeps the existing basic actor fallback. Do not fill the scene with demonstration actors.

### Selection Caption and Room Guide

The selected visible record gets a DOM status caption below Canvas naming its short session identity and activity, pointing to session details for state and evidence. The numbered guide retains full room names and role descriptions. Canvas hit areas are expanded to at least (44px) while the roster remains an alternate selection route.

### Asset Notices and Retry

Loading is a quiet status notice. Asset failure is an amber alert with a plain retry button; its message explicitly states that basic display remains. Use the global visible focus outline for keyboard controls. A retry reloads the asset batch; it does not modify session state.

## Do's and Don'ts

### Do:
- **Do** preserve the warm library material world and the root blue-gray workbench.
- **Do** keep species deterministic by session ID and render only eligible actual records.
- **Do** preserve source images, registered pivots, species-compatible scale, and readable silhouettes.
- **Do** fit the focused room on mobile and keep captions and room guidance in DOM text.
- **Do** preserve visible asset failure, fallback, retry, and reduced-motion behavior.

### Don't:
- **Don't** infer runtime state or role from species, standing pose, or decorative motion.
- **Don't** present standing assets as seated characters or a directional walking animation.
- **Don't** attach identity captions above character heads or bake readable interface text into raster assets.
- **Don't** turn asset normalization measurements or one-off furniture offsets into reusable design tokens.
