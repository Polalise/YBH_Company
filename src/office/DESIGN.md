---
name: DevSpace Office Runtime
description: A connected twelve-room raster office with persistent animal identities and bounded activity animation.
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
  appearance-picker:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "7px"
    width: "100%"
---

# Design System: DevSpace Office Runtime

## Overview

**Creative North Star: "밝은 아이소메트릭 사무실 관찰기"**

This scoped extension preserves the root workbench's calm blue-gray shell. Twelve rooms form the approved connected proposal layout with warm cream walls, oak floors, individual raster furniture and small animal figures. The overview shares proposal origins and dimensions. Focus preserves local furniture. The #104 ergonomic revision centres twelve desk chairs on their long working edge, removes the detached keyboard tray, and adds native rear seated art for sixteen species. The Korean evidence interface retains its existing authority in the root DESIGN.md.

The visible cast derives only from actual session records. A miniature is a spatial way to inspect those records; its appearance and animation do not supply evidence of attendance, execution, reasoning, or task completion.

**Key Characteristics:**
- Warm raster materials within restrained operational chrome.
- Shared 30-degree isometric projection and grounded sprite pivots.
- Stable room identity and local geometry across view-specific floor plans.
- Sixteen animal appearances with browser-local persistent session identity.
- Native front/rear seated art, prop-based front activity poses and bounded walking cycles.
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

Rooms use the shared 30-degree projection, warm oak floor planes, cream cutaway walls with room-specific openings, and purpose-specific furniture. The overview connects them with cream corridors on a shared low plinth. Asset pivots and bounds register furniture and figures to the same floor. Keep silhouettes and contact points visible; preserve species-compatible head scale when exporting assets rather than forcing identical total-height boxes.

Twelve room identities share local geometry and station definitions. The overview uses the proposal topology, dimensions, room origins, walls and doorway gaps. Work, verification and collaboration views retain their view-specific packing and fitted bounds; focus uses a local origin with unchanged internal room geometry. The room picker exposes all twelve targets. Reprojection is a view change, not an observed agent trip. Local dimensions are geometry contracts, not new shell design tokens.

Every focused room fits its available width with no forced canvas minimum width. Its canvas is (500px) tall on larger viewports and (360px) at widths up to (680px). The room guide remains below the scene, using three, two, then one column at the inherited (900px / 420px) breakpoints. Keep the legend in document flow, separate from the selected-session caption.

Room bounds, floor outline, furniture obstacles and interaction positions feed both drawing and navigation. Corridors prefer right-hand travel; intersections and room-entry crossings remain shared. The legacy fixed grid remains available for the isolated asset proof. This does not establish completed crowd simulation or fidelity to the full-floor concept.

The camera starts at fitted framing and supports (50–300%) relative zoom. Compact overlay controls provide minus, plus, a percentage readout, and 화면 맞춤. Pointer dragging pans the scene; a focused canvas accepts plus/minus, arrow keys, and Home, while Ctrl/Meta plus wheel changes zoom. Each view remembers its zoom and pan; observation updates preserve them. Keep these controls and the DOM guide outside the transformed scene so labels remain readable.

**The Selected Record Rule.** The server room shows at most six eligible actual session records; other rooms show at most four and combined views show at most twenty-four. Stable ID ordering and selected-record priority determine the visible cast. Omitted records remain in the roster, with a server overflow notice. Empty input stays empty.

The server room retains six reservations: two computer seats, two rack inspection positions, one workbench and one console. Ordinary rooms retain four and combined views at most twenty-four. All authored chairs support their real front/rear direction; meeting/planning/quota rooms seat all four occupants. Spare standing reservations remain outside furniture and at least 1.5u from the room entry and 1.6u from seated centres. Retain reservations across record reordering and release them when records disappear or change destination. Unknown activity belongs in the neutral corridor. Meeting, lounge and quota placement still requires observed grounds; silence, disconnection, manual review links and assumed usage limits do not establish attendance.

## Elevation & Depth

The raster rooms carry their own warm material shading. Individual furniture jobs, wall slices and actors share floor-depth ordering; each source raster stays indivisible for occlusion. Keep registered seat artwork lift separate from the ground point: selection rings stay on the floor and seated actors receive no extra actor shadow. Status anchors and hit regions follow the displayed actor. Preserve source pivots and readable silhouettes without claiming per-pixel contact or a physical rig. Surrounding panels retain the root system's restrained separators.

## Shapes

Preserve the source assets' soft silhouettes and material texture. Character ears, faces, and body proportions remain species-specific. Scale and position the registered sprite as a whole; retain original source images separately from normalized exports. Existing modest rounded controls and numbered guide markers continue the workbench language.

## Components

### Runtime Actors

2026-10-28 #119: 실제 표면 접촉·키오스크 측면 접근·서가/컵 가림·팔 없는 착석 몸통과 재질 손의 최신 기준은 `docs/design/contact-surfaces/README.md` → `material-hands.ts`·`desk-drawing.ts`·`action-drawing.ts` → `tests/surface-contact.test.ts`를 따른다. #114의 고정 팔 길이와 관측 경계는 유지한다.


2026-10-28 #114: 기물에 더 가까운 작업 위치와 고정 길이 상완·전완/팔꿈치, 어깨를 통과하지 않는 원호 경로는 `docs/design/close-reach/README.md` → `src/office/arm-rig.ts`·`action-drawing.ts` → `tests/arm-rig.test.ts`를 따른다. 기존 몸통·신체 비율과 착석 등록을 유지한다.


The #111 interaction revision is recorded in `docs/design/action-cycles/README.md`. Standing workstations use registered native body layers, independently composed near/far arms and a small head turn at the authored neck anchor. Idle arms hang down; viewing scans and occasionally points without touching; operating reaches, contacts, withdraws and checks. Keep feet fixed. Props react only within their measured surfaces; the open book and cup have explicit return phases and single-instance ownership. The empty coffee fixture receives one separate cup even without employees. Eligible observed activity gates every effect, and cycle completion never establishes tool success. Reduced motion retains a static viewing/operating pose and concrete verb. Existing selected-record text and native hover convey the verb without adding labels over every actor.

The cast comprises cat, dog, bear, rabbit, fox, red panda, deer, sheep, penguin, wolf, tiger, hamster, pig, hedgehog, otter, and raccoon dog. Appearance remains independent of list position, tool, provider, room, and runtime state. Reordering and selecting records must not change a registered appearance.

The browser-local versioned appearance registry migrates initially observed records with the original four-species mapping; newly encountered IDs in an established registry use the sixteen-species hash. Manual inspector selections persist in that same registry. Storage failure keeps a usable in-memory appearance and exposes the existing persistence message. This is browser-local display identity, not a shared assignment, job role, or observer record.

Two native front/back pose families plus horizontal reflection cover the four isometric travel directions. Use four-frame walking cycles for eligible position transitions and two-frame reading/typing cycles for eligible seated tool activity. Idle and waiting poses remain available; a missing dedicated fox waiting/sitting pose uses its static typing frame. Do not describe reflected directions as four separately authored camera views. Stop activity pose cycling when observation disconnects, the document is hidden, the scene is offscreen, or reduced motion is enabled.

Position transitions use bounded A* paths around logical furniture and wall regions, through room openings and destination approaches. At most two simultaneous transitions animate; larger updates place actors directly at their final reserved positions. Reduced motion and disconnected observation also use final placement. Navigation uses conservative desk/rack/bookcase envelopes with body clearance and room-specific wall footprints, including the connected floor's doorway gaps. Wall footprints follow the approved proposal geometry. Every A* edge, off-grid starting connector, and rendered movement segment is checked. These two-dimensional envelopes are not per-pixel furniture silhouettes, and this policy does not establish completed crowd walking. Pose playback expresses eligible recorded activity; it does not prove actual hand movement, attendance, or successful execution.

**The Prop Contact Rule.** Desk occupants use pelvis-registered rear art with hanging shins and extended forearms. Eligible tool activity drives a small wrist contact on a visible keyboard, page or pen display; gaps and disconnected observation preserve the same seated body and suppress the gesture. Standing reach art touches the authored prop surface; a console remains observation-only. Round-table rooms use matching backless padded seats, painted before their occupants. Approach and exit retain 280ms smoothstep and the navigation hold; this is position interpolation and pose change, not anatomical sitting or bending. See `docs/design/contact-poses/README.md` for #108's source landmarks, export order, visual proof and limitations.

Calm sitting remains visible while reading/typing frames decode. Rear walking falls back to rear idle; fox calm sitting retains the static native type-0 frame because no dedicated sit PNG exists. Reduced motion and disconnected observation snap contact placement and stop activity cycling. Existing two-traveler limits and conservative path checks remain.

### Raster Workspaces

Use the versioned full asset catalog, preserving original source images separately from normalized exports. Demand-load individual (1x / 2x) PNGs for the visible rooms, cast, current pose families, and bounded moving cast; release unused full-catalog images rather than loading a whole character atlas. Register every pose consistently so changing a frame does not shift its floor contact.

The connected floor adds thirteen normalized modules from assets/design-source/floor-v4: twelve are used by the overview, while the corner-wall module remains available and unused. Architecture samples the authored raster material onto exact logical floor, wall and doorway planes; wall openings and navigation footprints share the same geometry. Preserve the native original RGBA files and prompt metadata separately from runtime crop/resize exports. Source-candidate review flags describe that source-stage review, not the current runtime catalog. The native central-round-table-v3 replaces the tall pedestal silhouette with a low table; runtime registration keeps its floor contact aligned with the existing chairs.

Keep the last completed asset batch visible while replacement images decode, including observation changes and walking-pose requests. Show the initial loading notice only when no completed batch exists. Resize the canvas backing store only when its measured pixel dimensions actually change; an unchanged layout observation must not clear the scene through a redundant resize. These continuity rules preserve rendered artwork during updates without claiming every missing or failed image is available.

All twelve rooms consume individual furniture through the shared design renderer. Preserve room origins, envelopes, walls and doorways. Desk chairs sit at the long open working edge with NE-facing native rear seated characters. Books, keyboards and pen displays remain on their supported tabletop; no runtime-only side tray. Authored and runtime furniture transforms match. New desk chairs paint after rear occupants; backless round-table seats paint before them. Pelvis registration and source-compatible body scale retain the seat contact independently of head/ear bounds. Artwork registration never moves the floor selection ring. Preserve original RGBA atlases, prompts and reference/export hashes. Split complete alpha-connected silhouettes rather than assumed grid cells. Rooms render their furniture without actor records; never introduce synthetic cast into live observation.

### Room Picker

The labeled native select uses a white surface, fine divider border, modest corners, inherited compact type, and the existing visible focus outline. It chooses a room framing from the shared world; it does not relocate rooms, assign actors, or assert a session's activity.

### Appearance Picker

The inspector's labeled native select offers all sixteen appearances using the existing white field, thin border, modest corners, and visible keyboard focus. A nearby caption explicitly says the choice is display-only and saved in this browser; a storage-error message explains when the choice applies only to the current screen. Changing appearance does not alter observation evidence or dispatch work.

### Selection Caption and Room Guide

The selected visible record gets a DOM status caption below Canvas naming its short session identity and activity, pointing to session details for state and evidence. The numbered guide retains full room names and role descriptions. Canvas hit areas are expanded to at least (44px) while the roster remains an alternate selection route. Room captions and status indicators are composed after furniture and stay inside the canvas. Status indicators follow a fixed world anchor above their owner, independent of surrounding actors and pose bounds; they never search for free space. Overlaps retain stable positions, with the selected indicator painted last. Processing bubbles select their owner and open the evidence inspector; the DOM thought/activity-detail button provides keyboard access. The inspector shows explicit provider reasoning summaries and public progress commentary as plain text; private analysis and encrypted content remain excluded. Displaced room captions retain a leader to their room anchor. Show at most three processing bubbles, with selected-record priority; every record keeps one independent compact status dot at a fixed world offset beside the body. The dot never moves into the bubble, follows sprite-frame bounds, or searches for space; bubble visibility and selection change neither its size nor its attachment point. Faces never carry status dots. The roster and inspector retain the full state text.

### Asset Notices and Retry

Loading is a quiet status notice. Asset failure is an amber alert with a plain retry button; its message explicitly states that basic display remains. Keep the degraded state and retry action visible across observation updates and asset-key changes. A failed loader does not issue further batch requests until the user explicitly retries, avoiding repeated requests to a failing image endpoint. Use the global visible focus outline for keyboard controls. Retry creates a fresh loader and reloads the required asset batch; it does not modify session state.

### Camera Controls

The camera toolbar is a compact translucent white group with a fine divider border, modest corners, dark controls, a muted tabular percentage, and pale blue hover. Zoom buttons disable at the range limits. The canvas uses grab/grabbing cursors and a visible inset focus outline. Desktop help names dragging and Ctrl-wheel; mobile hides that extra help while retaining the controls and accessible description. Panning and zooming affect framing only, leaving room positions and observation records intact.

### Isolated Design Proof

The separate design-proof surface reuses the asset loader, sprite renderer, and room assembly code to inspect poses and room interactions. It labels its cast as synthetic, links back to actual observation, and connects to no observation API or database. Keep synthetic lounge, quota, or meeting interaction examples isolated from actual session attendance and evidence.

## Do's and Don'ts

### Do:
- **Do** preserve the warm library material world and the root blue-gray workbench.
- **Do** preserve registered session appearances and browser-local manual choices, and render only eligible actual records in the live office.
- **Do** preserve source images, registered pivots, species-compatible scale, and readable silhouettes.
- **Do** preserve shared room identity and local geometry across view-specific origins, fit focused rooms on mobile, and keep captions and room guidance in DOM text.
- **Do** preserve visible asset failure, fallback, retry, and reduced-motion behavior.
- **Do** preserve the last completed asset batch during replacement loading and preserve camera framing across observation updates.

### Don't:
- **Don't** infer runtime state, role, or successful work from species or pose playback.
- **Don't** treat decorative chairs as interactive seats or reflected directions as independently authored views.
- **Don't** attach identity captions above character heads or bake readable interface text into raster assets.
- **Don't** turn asset normalization measurements or one-off furniture offsets into reusable design tokens.
- **Don't** infer meeting attendance, lounge or quota placement from silence, disconnection or manual review links, or describe the two-move transition policy as completed crowd walking.
- **Don't** mix synthetic design-proof occupants with live session records or attendance claims.
- **Don't** repaint an arbitrary furniture strip over actors or claim exact foreground occlusion for flattened room assemblies.
