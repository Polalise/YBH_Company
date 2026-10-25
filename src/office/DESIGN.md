---
name: DevSpace Office Runtime
description: A stable twelve-room floor with two raster workspaces and evidence-based animal identities.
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
  room-picker:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    padding: "7px 30px 7px 10px"
---

# Design System: DevSpace Office Runtime

## Overview

**Creative North Star: "밝은 아이소메트릭 사무실 관찰기"**

This scoped extension preserves the root workbench's calm blue-gray shell. The library and development room add warm cream walls, oak floors, softly shaded furniture, and small animal figures through raster assets. Twelve stable room positions support the whole floor, purpose filters, and individual room focus. The other ten rooms retain legacy geometry or empty foundations; their finished raster art is not established. The Korean evidence interface retains its existing authority in the root DESIGN.md.

The visible cast derives only from actual session records. A miniature is a spatial way to inspect those records; its appearance and animation do not supply evidence of attendance, execution, reasoning, or task completion.

**Key Characteristics:**
- Warm raster materials within restrained operational chrome.
- Shared 30-degree isometric projection and grounded sprite pivots.
- Stable room coordinates across the whole floor, filters, and room focus.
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

Twelve room positions have one shared world definition. The whole-floor composition is the thirteenth target, combining those rooms rather than introducing a thirteenth room. Purpose filters hide rooms without repacking their coordinates; focusing a room changes framing without changing its world position. The room picker exposes all twelve room targets.

Every focused room fits its available width with no forced canvas minimum width. Its canvas is (500px) tall on larger viewports and (360px) at widths up to (680px). The room guide remains below the scene, using three, two, then one column at the inherited (900px / 420px) breakpoints. Keep the legend in document flow, separate from the selected-session caption.

**The Selected Record Rule.** Each room shows at most four eligible actual session records; combined views show at most twenty-four. Stable ID ordering and selected-record priority determine the visible cast. Omitted records remain in the roster. Empty input stays empty.

Standing positions are reserved by session ID and retained across record reordering. Remove reservations when records disappear or change destination. Unknown activity belongs in the neutral corridor. Lounge and quota-room foundations do not acquire occupants from silence, disconnection, or an assumed usage limit; placement requires observed grounds.

## Elevation & Depth

The two raster rooms carry their own warm material shading. Depth comes from the isometric floor, cutaway walls, furniture overlap, and actor grounding ellipses. Their furniture assemblies and actors share floor-depth ordering; each desk and its props remain one assembly so a monitor cannot sort behind its own desk. This is limited to the two connected raster rooms and does not establish general seating masks, organic occlusion, or precise collision silhouettes. The blue selection ellipse remains a floor marker; readable identity text belongs below the canvas. Surrounding panels keep the root system's restrained separators.

## Shapes

Preserve the source assets' soft silhouettes and material texture. Character ears, faces, and body proportions remain species-specific. Scale and position the registered sprite as a whole; retain original source images separately from normalized exports. Existing modest rounded controls and numbered guide markers continue the workbench language.

## Components

### Runtime Actors

Cat, dog, bear, and rabbit share the standing southeast asset contract. Species derives deterministically from session ID, independent of list position, tool, provider, or room. Reordering and selecting records must not change species. These are static standing images: position interpolation and subtle motion do not imply a walking cycle, seated pose, or observed runtime behavior. Keep reduced-motion behavior and offscreen/hidden rendering suspension.

Preserve the existing four-species hash contract. Adding species requires an explicit assignment-version and persistence policy that preserves existing identities; expanding the current modulo list changes incumbent assignments.

Position transitions use bounded A* paths around logical furniture and wall regions, through room-front exits and destination approaches. At most two simultaneous transitions animate; larger updates place actors directly at their final reserved positions. Reduced motion also uses final placement. Logical navigation regions are not calibrated furniture silhouettes, and this policy does not establish completed crowd walking or directional animation.

### Raster Workspaces

Use the versioned production catalog and atlas loader, preserving original source assets. Load resolution appropriate to display density. The library combines bookcase, reading furniture, lamp, and book; the development room combines cabinet, task chair, desk, monitor, and keyboard/mouse. When required architecture cannot load, retain the existing vector fallback. A missing character keeps the existing basic actor fallback. Do not fill the scene with demonstration actors or treat the remaining ten foundations as finished art.

### Room Picker

The labeled native select uses a white surface, fine divider border, modest corners, inherited compact type, and the existing visible focus outline. It chooses a room framing from the shared world; it does not relocate rooms, assign actors, or assert a session's activity.

### Selection Caption and Room Guide

The selected visible record gets a DOM status caption below Canvas naming its short session identity and activity, pointing to session details for state and evidence. The numbered guide retains full room names and role descriptions. Canvas hit areas are expanded to at least (44px) while the roster remains an alternate selection route.

### Asset Notices and Retry

Loading is a quiet status notice. Asset failure is an amber alert with a plain retry button; its message explicitly states that basic display remains. Use the global visible focus outline for keyboard controls. A retry reloads the asset batch; it does not modify session state.

## Do's and Don'ts

### Do:
- **Do** preserve the warm library material world and the root blue-gray workbench.
- **Do** keep species deterministic by session ID and render only eligible actual records.
- **Do** preserve source images, registered pivots, species-compatible scale, and readable silhouettes.
- **Do** preserve shared room positions across views, fit focused rooms on mobile, and keep captions and room guidance in DOM text.
- **Do** preserve visible asset failure, fallback, retry, and reduced-motion behavior.

### Don't:
- **Don't** infer runtime state or role from species, standing pose, or decorative motion.
- **Don't** present standing assets as seated characters or a directional walking animation.
- **Don't** attach identity captions above character heads or bake readable interface text into raster assets.
- **Don't** turn asset normalization measurements or one-off furniture offsets into reusable design tokens.
- **Don't** infer lounge or quota placement from silence or disconnection, or describe the two-move transition policy as completed crowd walking.
