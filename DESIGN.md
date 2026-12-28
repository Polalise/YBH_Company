---
name: DevSpace Office
description: DevSpace Office의 사무실 시각 기준과 두 모드의 적용 범위.
colors:
  workspace: "#eef2f6"
  panel: "#ffffff"
  navigation: "#f8fafc"
  ink: "#243243"
  muted: "#596879"
  line: "#e1e7ed"
  accent: "#336ab1"
  selected-navigation: "#e4edf8"
  selected-row: "#edf3fa"
  scene: "#e8edf2"
  recent: "#4b896c"
  history: "#8996a3"
  reading-floor: "#e7d6bd"
  search-floor: "#d9eee6"
  review-floor: "#f1e5ca"
  testing-floor: "#d5ebe8"
  studio-floor: "#f1ddd2"
  meeting-floor: "#dfe0f0"
  selection-fill: "#c7dbf4"
  selection-ink: "#173f70"
  focus-ring: "#6598d9"
  scrollbar-thumb: "#c5ced7"
  brand-mark: "#2c4f75"
  connection-warning: "#b27b32"
  selected-nav-ink: "#285d9d"
  floor-outline: "#d2dce6"
  floor-caption: "#647486"
  nav-note-caption: "#697786"
  sidebar-caption: "#677789"
  observer-caption: "#536b82"
  recent-fill: "#e5f0e9"
  recent-ink: "#3c7457"
  scope-caption: "#657486"
  scene-caption: "#5c6e80"
  empty-scene-icon: "#7a93aa"
  count-caption: "#6a7f92"
  search-icon: "#748495"
  search-placeholder: "#68798b"
  session-avatar-ink: "#6585aa"
  actor-failure: "#b35353"
  failure-fill: "#f6e9e7"
  failure-ink: "#a44d42"
  session-caption: "#60758a"
  session-time: "#617487"
  session-chevron: "#73859a"
  inspector-title: "#344a60"
  identity-avatar-ink: "#587ca7"
  fact-label: "#66798b"
  evidence-disclosure: "#566e86"
  history-note-ink: "#726248"
  history-note-fill: "#f6f1e8"
  activity-heading: "#62798e"
  timeline-dot: "#8da6bd"
  timeline-failure: "#b46056"
  timeline-caption: "#6a7d90"
  timeline-code: "#61768b"
  evidence-note: "#62778b"
  empty-inspector-icon: "#7890a5"
  empty-inspector-title: "#3b5369"
  warning-fill: "#fff3dc"
  warning-ink: "#74501e"
  room-legend-ink: "#435566"
typography:
  headline:
    fontFamily: "Pretendard, 'Malgun Gothic', 'Apple SD Gothic Neo', system-ui, sans-serif"
    fontSize: "27px"
    fontWeight: 650
    lineHeight: 1.25
    letterSpacing: "-0.035em"
  title:
    fontFamily: "Pretendard, 'Malgun Gothic', 'Apple SD Gothic Neo', system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 650
    lineHeight: 1.55
  body:
    fontFamily: "Pretendard, 'Malgun Gothic', 'Apple SD Gothic Neo', system-ui, sans-serif"
    fontSize: "14px"
    lineHeight: 1.55
  navigation:
    fontFamily: "Pretendard, 'Malgun Gothic', 'Apple SD Gothic Neo', system-ui, sans-serif"
    fontSize: "13px"
    lineHeight: 1.55
  session-title:
    fontFamily: "Pretendard, 'Malgun Gothic', 'Apple SD Gothic Neo', system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 550
    lineHeight: 1.55
  code:
    fontFamily: "Consolas, monospace"
    fontSize: "11px"
    lineHeight: 1.55
  brand:
    fontFamily: "Pretendard, 'Malgun Gothic', 'Apple SD Gothic Neo', system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 650
  mobile-headline:
    fontFamily: "Pretendard, 'Malgun Gothic', 'Apple SD Gothic Neo', system-ui, sans-serif"
    fontSize: "24px"
    fontWeight: 650
  metadata:
    fontFamily: "Pretendard, 'Malgun Gothic', 'Apple SD Gothic Neo', system-ui, sans-serif"
    fontSize: "11px"
    lineHeight: 1.55
rounded:
  small: "5px"
  control: "7px"
  avatar: "8px"
  container: "9px"
  scene: "10px"
  room-marker: "4px"
  icon-control: "6px"
  identity-avatar: "13px"
spacing:
  tight: "5px"
  compact: "7px"
  related: "10px"
  row: "12px"
  section: "15px"
  mobile-gutter: "16px"
  main-gutter: "30px"
components:
  navigation-item:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.navigation}"
    rounded: "{rounded.control}"
    padding: "10px 12px"
  navigation-item-selected:
    backgroundColor: "{colors.selected-navigation}"
    textColor: "#285d9d"
    rounded: "{rounded.control}"
    padding: "10px 12px"
  session-row:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink}"
    padding: "14px 16px"
  session-row-selected:
    backgroundColor: "{colors.selected-row}"
    textColor: "{colors.ink}"
    padding: "14px 16px"
  session-list:
    backgroundColor: "{colors.panel}"
    rounded: "{rounded.container}"
  office-stage:
    backgroundColor: "{colors.scene}"
    rounded: "{rounded.scene}"
  search-input:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    padding: "5px 0"
    width: "150px"
  board-button:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.panel}"
    rounded: "{rounded.small}"
    padding: "9px 14px"
  board-field:
    backgroundColor: "{colors.navigation}"
    textColor: "{colors.ink}"
    rounded: "{rounded.small}"
    padding: "9px 10px"
  office-view-selected:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.accent}"
    rounded: "{rounded.small}"
    padding: "8px 16px"
---

# Design System: DevSpace Office

## Overview

아래 사무실 중심 규칙은 Virtual Company에 적용한다. [Session Observatory](OBSERVATORY.md)는 같은 상태 용어와 색상 의미를 유지하고 표·필터·상세 읽기를 우선한다.

**Creative North Star: "밝은 아이소메트릭 사무실 관찰기"**

The established world is a bright miniature office inside a quiet desktop workbench. Warm shelving, muted mint flooring, cool desks, small figures, and low cutaway walls make tool activity spatially recognizable. The surrounding Korean interface is restrained, with white surfaces and inspectable evidence.

This refresh merges the incumbent visual contract with `src/style.css`, `src/App.tsx`, `src/Office.tsx`, `src/rooms.ts`, and `src/TaskBoard.tsx`. Visual authority remains `docs/아이소메트릭_화면_공간_행동_기준.md` §§5–7; its proposed measurements and colors are not extracted implementation tokens. The build uses a Canvas 2D isometric scene fitted to the selected room layout. No approved composition image, fidelity target, 3D engine, or additional design framework is established.

**Key Characteristics:**
- A large miniature office framed by project navigation and session evidence.
- Cool neutral chrome, restrained blue selection, warm wood and mint scene materials.
- Textual observation states paired with small color signals.
- Session identity shared by actor, roster selection, and evidence inspector.
- Responsive reading order and an explicit reduced-motion control.
- Ten room identities and flat manual work records within the established workbench.

## Colors

The palette combines a cool workbench with quiet office materials; frontmatter values describe the current build.

### Primary
- **Workbench Blue** (`accent`): keyboard caret, selected actor ring, and movement checkbox. Pale selected navigation and roster surfaces support the same selection hierarchy.

### Secondary
- **Warm Reading Floor** (`reading-floor`): the library's wood-toned zone; furniture uses related warm shades. This replaces the prior brief's proposed wood value with the actual floor material.
- **Search Mint** (`search-floor`): external-information space, distinct from editing and command areas.
- **Review Amber** (`review-floor`): the inspection room, separated from test execution by name and description.
- **Laboratory Mint** (`testing-floor`): tests and reproduction work, with paired monitors.
- **Studio Peach** (`studio-floor`): artifact production, with four small colored work samples.
- **Meeting Lavender** (`meeting-floor`): the shared table and manually recorded review connections.

### Tertiary
- **Recent Green** (`recent`): recent-event legends and connected/recent indicators.
- **History Slate** (`history`): historical actor indicators and history legend, accompanied by written state labels.

### Neutral
- **Cool Workspace** (`workspace`): main application background.
- **White Panel** (`panel`): header, inspector, project rows, and roster.
- **Navigation Mist** (`navigation`): project rail and quiet hover surfaces.
- **Office Ground** (`scene`): enclosing scene stage.
- **Slate Ink / Secondary Slate** (`ink`, `muted`): primary content and supporting explanation.
- **Fine Divider** (`line`): panel boundaries and grouped facts.

**The Evidence Color Rule.** Color accompanies a written state; green recent activity does not claim a verified running process or completed task.

## Typography

**Body and UI Font:** the frontmatter Korean sans-serif stack, using available local fonts. Pretendard is named but not bundled. There is no separate editorial display face.

**Label/Mono Font:** Consolas with monospace fallback for paths, session identifiers, and evidence positions.

### Hierarchy
- **Headline:** page title, reduced to (24px) on mobile.
- **Title:** section headings; session identity uses the same size with weight (600).
- **Body:** the root inheritance size. Compact controls and supporting labels override it; not every paragraph is body-sized.
- **Navigation:** desktop project controls, reduced to (12px) on mobile.
- **Session title:** compact, medium-weight roster identity. Supporting state text is (11px) on desktop and mobile.
- **Code:** wrap paths with `overflow-wrap: anywhere` and normal whitespace; evidence details contain a smaller local override.

Supporting metadata has a minimum (11px) size, including timeline entries, compact navigation labels, and footer details. Mobile headline is (24px); the brand mark label is (16px). The root inheritance size remains (14px).

## Layout

Desktop uses a centered application grid capped at (2000px): a (65px) header, (208px) left rail, flexible center, and (294px) inspector. Main top/side gutters are (30px). Overview, office, roster, manual work board, and collection footer appear in sequence. The roster scrolls within a (365px) maximum height; the evidence timeline has its own scroll area.

At widths of at least (1550px), rails become (224px / 310px), main side gutters become (42px), and the canvas grows from (470px) to (550px) tall. At widths up to (1150px), navigation becomes (174px), and the inspector moves beneath the center in the second grid column. It remains reachable in its default open state; the header control can hide it.

At widths up to (680px), reading order is header, horizontally scrollable project navigation, main content, inspector. Side metadata disappears from navigation, main gutters become (16px), canvas height becomes (330px), and inspector facts become one column. The room guide sits below the scene at every viewport: three columns above (900px), two columns up to (900px), and one column up to (420px). Each entry pairs a room number and name with a plain-language role description in (12px) type. When actual canvas width is below (500px), floor labels become matching numbers; larger labels show both number and name.

**The Readable Room Rule.** Keep numbered canvas markers paired with the visible room guide and role descriptions at every viewport. Explanations must remain available without hover or an extra tap, including when no sessions are present.

The 전체 / 작업 / 검증 / 협업 controls sit above the scene. Each view fits its rooms within the existing stage height rather than growing the canvas. Room numbers remain stable across views. The manual task board follows the session list with a (36px) top gap; production summaries and review connections use (32px) section gaps. Inline forms use two columns with (15px) gaps and collapse to one column at (680px). Task actions wrap, timestamps get their own row, and production definition rows stack on mobile.

## Elevation & Depth

Panels rely on tonal layering and thin separators. Depth belongs principally to the miniature: projected top/side faces, low walls, furniture, actor grounding ellipses, and a soft floor shadow. The centered empty-office message is the limited UI exception, with a diffuse shadow above the scene.

### Shadow Vocabulary
- **Miniature floor:** Canvas shadow color `#899aaa45`, blur (25 × scene scale), vertical offset (18 × scene scale).
- **Empty-office overlay:** `0 12px 30px #536d8320`.

**The Miniature Depth Rule.** Keep strong spatial depth in the office; use restrained separators for workbench panels.

## Shapes

Controls and grouped surfaces use modest rounded corners: small detail fields and pills, medium navigation controls and avatars, larger lists and stage. Panel boundaries remain straight. Dots are circular; session icons sit in rounded squares. Scene geometry is isometric and gently colored, with small rounded figures rather than oversized pixel characters or heavy dark outlines.

## Components

### Buttons and Navigation

Project and session selection are full-row buttons. Navigation uses transparent rest, pale neutral hover, and pale blue selection; a chosen session uses the selected-row fill. Floor numbers and names keep project identity recognizable. The inspector toggle is a transparent icon button with a pale hover surface. The connection-error banner exposes a white retry button.

Focusable controls inherit `3px solid #6598d9` outlines with (3px) offset. Disabled buttons use reduced opacity and a default cursor. Manual board save and add actions use a blue fill, white text, (5px) corners, and (9px 14px) padding; their hover uses the existing brand-mark tone. Underlined blue text buttons carry edit, delete, cancel, and session selection actions. Space-view buttons use transparent rest, pale blue hover, and a white selected surface with a blue inset bottom edge and `aria-pressed` state.

### Chips and State Indicators

The visible legend below the scene explains the actor-side dots: green for recent active activity, red for the last failed outcome, and gray for idle or unconfirmed activity. Labels accompany every color and wrap on mobile. The red dot uses the existing Canvas actor failure color (`actor-failure`, `#b35353`).

Compact neutral pills pair state text with quiet backgrounds. Recent project pills use green tint. Connection status combines a dot and explicit text. Failures have red-tinted avatar or timeline accents backed by observed outcomes; a dot alone is insufficient evidence.

### Cards / Containers

Project overview rows share a white group with rounded outer corners. The roster uses the container radius and thin row dividers. Inspector facts use flat separators. The stage uses its own blue-gray ground and scene radius; its empty-state overlay stays inside it.

### Inputs / Fields

Search pairs a small icon with a transparent borderless input and global visible focus. Its desktop width is the frontmatter value; mobile reduces it to (124px). It filters by session identifier, summary, or checkout path. Motion reduction is a native checkbox with blue accent.

Manual forms remain inline on white surfaces. Inputs, selects, and resizable textareas use the navigation tint, a thin divider-colored border, small corners, and (9px 10px) padding. Labels and essential task text use (12px), task titles (14px), and timestamps (11px). Native fieldsets disable related controls during saves. Errors appear in the existing amber banner with an alert role.

### Isometric Office

2026-10-28 #119: 실제 표면 접촉·키오스크 측면 접근·서가/컵 가림·팔 없는 착석 몸통과 재질 손의 최신 기준은 `docs/design/contact-surfaces/README.md` → `material-hands.ts`·`desk-drawing.ts`·`action-drawing.ts` → `tests/surface-contact.test.ts`를 따른다. #114의 고정 팔 길이와 관측 경계는 유지한다.


2026-10-28 #114: 기물에 더 가까운 작업 위치와 고정 길이 상완·전완/팔꿈치, 어깨를 통과하지 않는 원호 경로는 `docs/design/close-reach/README.md` → `src/office/arm-rig.ts`·`action-drawing.ts` → `tests/arm-rig.test.ts`를 따른다. 기존 몸통·신체 비율과 착석 등록을 유지한다.


The #111 station-state revision in `docs/design/action-cycles/README.md` is authoritative for standing interactions: registered body layers, independently composed arms, viewing/operating cycles, prop reactions, one movable book/cup and selected/hover verbs. It preserves #108's seated contacts and the evidence boundaries below.

The #108 contact revision in `docs/design/contact-poses/README.md` and `src/office/DESIGN.md` is authoritative for current seating and prop gestures. It supersedes the historical rear-standing, keyboard-tray and static-rear limitations below: desks use pelvis-registered rear bodies and wrist contacts; round-table rooms use backless padded seats; eligible pen and standing interactions have visible prop contacts. The room envelope, camera, identity, accessibility and evidence boundaries below remain applicable.

The runtime office extension is recorded in `src/office/DESIGN.md` and `src/office/.impeccable/design.json`. Rooms use warm cream-and-oak architecture and authored raster furniture; sixteen animal appearances use a browser-local versioned registry that preserves migrated four-species identities and inspector choices. Original source images and species-compatible scale remain authoritative. Demand-load individual density-appropriate PNGs for visible rooms and required poses. For current layout geometry, `docs/design/layout-phase1/README.md` records the approved proposal's layout-only implementation; `docs/design/VERIFICATION_LAYOUT.md` describes retained verification-view behavior and camera memory. The root palette and unrelated components retain their established authority.

Views use fitted bounds from `src/office/layout.ts`. The all-room view shares the proposal's twelve room origins, dimensions, wall segments and open doorways. Work/verification/collaboration views retain their subset packing; focus relocates the room origin to zero while preserving its internal layout. Capacities remain four reservations per ordinary room, six in the server room and twenty-four visible records overall, with selected-record priority. Seating now uses every supported front-facing furnished chair, commonly two per furnished ordinary room, two server computer seats and two front round-table seats; rear reservations remain standing at their approaches. Extra reservations use reachable waiting positions without inventing furniture. The live renderer and proposal share `src/office/design-furniture.ts`, preserving v2 room, desk and chair origins, scales, reflections, depth and pivots. The observer alone moves developer-desk keyboards to a supported side/pullout tray; the isolated proposal retains original item transforms. Wall slices and individual furniture jobs sort with actors by floor depth; each raster remains indivisible for occlusion. Fractional room origins connect A* paths to exact goals only after the final segment passes collision checks.

Room names follow fixed world anchors and are omitted when offscreen or overlapping actors/status; they never relocate to screen edges or follow walking actors. Two native front/back pose families plus horizontal reflection supply four travel directions, with four-frame walking and two-frame eligible reading/typing cycles. Animate at most two simultaneous A* position transitions; larger updates, reduced motion, and disconnected observation use final placement. Existing directional lane preference remains within the navigation grid. Camera controls offer fitted framing, 50–300% relative zoom, and panning; observation updates preserve framing and the last completed asset batch while replacement images decode. Stop activity pose cycling while disconnected, hidden, offscreen, or reduced. Unknown activity uses the neutral corridor; lounge/quota occupants require observed grounds. Fit focused rooms on mobile and keep the legend separate from the DOM selection caption.

The twelve rooms, in stable floor order, are 자료실, 개발실, 사용자 자리, 회의실, 정보검색실, 서버실, 검사실, 실험실, 공동 미팅룸, 제작 스튜디오, 휴게실, and 충전실. All twelve now compose individual v2 furniture items; prior whole-room assembly images and arbitrary vector furniture are removed from the observation scene. Healthy images render furniture without occupants. The five added study PNGs retain original 2x frames, scale and pivots at DPR1/2; asset loading still exposes retry. Selected actors add a blue grounding ring, a small marker for seated selection, and a DOM caption below Canvas. Appearance and pose never establish attendance, runtime success, or task completion. The isolated design-proof surface labels its synthetic cast and uses no observation API or database; its interaction examples remain separate from live evidence.

**The Live Layout Scope Rule.** Preserve approved room, desk and chair origins and observed session identity. The observer may apply the documented keyboard-tray contact refinement without altering the isolated proposal. Keep selection rings on the floor, separate seat artwork lift from ground contact, and omit the extra actor shadow while seated. Sharing furniture and pose playback never establishes attendance or successful work.

**The Prop Contact Rule.** Use every furnished chair supported by native front-facing seated art; rear reservations stay standing at their approaches. Read or type only at compatible visible props during eligible observed tool activity; tables, lounge seats and pen displays use calm sitting. Approach and exit interpolate for 280ms with smoothstep, holding navigation during chair exit; this is position interpolation and pose change, not anatomical sitting or bending.

Developer-desk keyboards alone receive local screen offsets (dx −1.3, dy −0.98) onto a dimensioned side/pullout tray textured from the existing authored desk PNG, with visible metal supports. No new generated asset ships. While work frames decode, keep a calm seated fallback; rear walking falls back to rear idle. Fox calm sitting uses its static native type-0 because a dedicated sit image is absent.

See `.impeccable/surfaces/src-office-tsx.md` and `docs/design/interactions/` for the refined contact contract and recorded tests. The isolated proposal route keeps its own no-observer/no-database boundary.

Room placement expresses work purpose separately from observed tool activity and runtime phase. Explicit test and static-check commands can supply the last observed purpose; manual cards can supply a clearly labeled placement. Neither creates attendance or changes runtime evidence. The HTML room guide keeps full names, descriptions, and the manual review-connection count visible outside Canvas; the meeting count explicitly says 실시간 참석 미확인.

### Manual Work Board and Review Connections

Review-connection drafts stay visible across remote edits and deletion. A conflicting edit disables save and offers an explicit reload; deletion offers an explicit discard. History disclosure states how many older entries were omitted by the retention limit. Reuse the existing inline warning and caption styles for these states.

Task records are flat white rows with thin separators and (18px 20px) padding, reduced to (16px) on mobile. They show project, stage, manual state, owner, parent, prerequisites, acceptance criteria, evidence notes, and artifact version with wrapped text. A manual state pill and timestamp preserve provenance. Prerequisite and stale-version notes reuse the amber warning treatment. A four-row production summary groups the manually assigned document, presentation, design, and analysis seats.

Review connections use the same row language, two participant name columns, explicit attendance uncertainty, artifact ID/version, a collapsible manual history, and inline status fields. The add form is a native disclosure. These controls record local user intent; they do not run agents, send messages, or turn review status into observed completion.

### Work Targets

Session rows include a two-line preview of the most recent available work detail. The inspector's 최근 확인 작업 section shows the recorded action, up to three file names or web links, and the observation's event time. The same detail remains attached to its timeline event. Link text uses the source title with a separate (11px) hostname; action and target text use (11–12px) type, wrap long paths, and inherit the existing ink, muted, accent and divider colors. Search results, open requests, and missing target metadata retain distinct wording. This section describes recorded targets without claiming current execution or inferring a feature's intent.

The scene draws the selected session plus active sessions with an event less than two minutes old. The roster retains historical sessions; selecting a historical row can bring that single historical actor into the scene. The scene caption explicitly separates visible figures (화면 N명) from roster records (관측 N개). Neither count asserts a running process. Actor and row selection synchronize identity and evidence.

Actors first appear directly at observed destinations. Activity changes move them through the central aisle; reduced motion places them immediately. A stationary actor with a recent active record has a small vertical work motion; returned, interrupted, unknown and stale stationary actors remain still. Reduced motion and a hidden browser document disable the bob. This indicates recent recorded work rather than confirmed process health. The browser preference initializes the control and the user may change it. The build does not establish phone/report/entrance/exit lifecycle animations.

Between tools, a recent active turn uses a small head tilt, hand at the chin and three thought dots. The list and inspector label this observable interval `요청 처리 중`; it does not assert access to private reasoning. Input waits, active tools and Work catalog entries do not use this signal. Stale records or disconnected observation use static muted dots and `활동 확인 대기`. Reduced motion, a hidden document or an offscreen canvas stops the new motion while keeping its static signal. Returned and interrupted turns remove it.

### Thought and Progress Summaries

The inspector places a plain-text thought/progress section after identity. Distinguish provider reasoning summaries from public progress commentary, include timestamp/provider/evidence and restored or previous-turn labels, and keep older entries in a native disclosure. Missing summaries and unsupported Work records have explicit empty states. A disconnected observer retains the last received text with a notice. Never infer runtime or completion from a summary. Keep new summary text at 13px, metadata at 12px, natural line breaks and arbitrary-word wrapping, with a bounded scroll area for long content. Bubble clicks and the keyboard detail button focus this section. Private analysis, encrypted content, final answers and tool outputs stay excluded; no generated thought narration.

### Owned Single Execution

A native disclosure inside the manual board separates explicit owned execution from observation and manual records. Use incumbent fonts, buttons and lines; reveal settings, the immutable task/worktree review, cost and read-access limits before the start action. Distinguish requesting cancellation, native interruption, process-only stop and unknown closure in text. Keep returned answers plain, bounded and opt-in; source IDs remain in technical disclosures. The mobile flow uses stacked full-width fields and 44px controls.

### Project Memory Retrieval

Extend StaffPanel with a native disclosure, explicit project selection, employee-ID classification, literal query and bounded source list. Keep provenance, modification time and old/unknown-time labels visible. Use inherited fields/buttons, mobile stacked controls and 44px checkbox labels. Review proposals use controlled templates and plain read-only JSON after a fresh directory version check; remove them when sources change. No confidence scores, autonomous motion or model narration.

### Evidence Inspector

Show identity, last activity, time, observed version, source, and expandable identifiers. Timeline entries distinguish restored from newly received records and expose evidence positions. The history-limit note explains truncated history. Connection failure preserves the last view and offers retry; silence never becomes verified completion.

### Connected Office Proposal

The isolated `/office-proposal.html` route and self-contained `docs/design/office-proposal/preview.html` extend this world with a continuous twelve-room floor. Cool workbench chrome, blue selection, cream corridors, oak rooms and authored PNG furniture retain the incumbent identity. The proposal uses 46 PNG assets, including the five previously generated v2 furniture assets; it establishes no new global tokens.

**The Proposal Coordinate Rule.** Overview and room focus use the same global furniture, actor and workpoint coordinates; camera framing alone changes. The 38 workpoints connect through public corridors and open (1.6u) doorways, whose wall segments also drive collision checks. The scene remains dominant beside a narrow directory. At mobile widths up to (620px), the directory scrolls horizontally and the overview adds a wrapping two-column guide pairing every floor number with its room name and purpose.

Camera controls support drag/arrow panning, relative zoom (65–300%), fit/Escape, and room selection. PNG export refits the selected view to (2560 × 1800) while retaining occupant/path toggles. A visible synthetic-example label applies to the cat/rabbit occupants and one entrance-to-workpoint trip; reduced motion places that traveler at arrival without walking and removes control transitions. Loading errors expose retry. This proposal has no observation API or database integration; its routes and poses do not establish all-species contact, crowd traffic, live attendance or runtime success. See `.impeccable/surfaces/src-office-proposal-tsx.md` for its scoped contract.

## Do's and Don'ts

### Do:
- **Do** keep the bright miniature office central and supporting chrome restrained.
- **Do** synchronize actor, roster, and evidence selection by real session identity.
- **Do** preserve explicit state wording, visible keyboard focus, and reduced-motion behavior.
- **Do** retain historical records in the roster while keeping canvas population selective.
- **Do** reflow the inspector below main content on narrower screens and keep all ten room names readable through the numbered guide on mobile.
- **Do** label manual placement, task state, and review connections separately from observed activity and runtime phase.

### Don't:
- **Don't** imply that historical presence, recent activity, or a returned response proves a live process or verified task completion.
- **Don't** add invented employees, role identities, attendance, or agent-execution claims to observation and manual records.
- **Don't** turn the bright miniature into a dark, neon, heavily outlined pixel scene.
- **Don't** promote the current smallest metadata sizes into defaults for new essential content.
- **Don't** claim approved-comp fidelity or unimplemented phone/report/entrance animations.


## Functional palette review — 2026-10-20

Agent review retained these existing functional colors after checking their actual selectors. They describe the built surface, rather than widening a detector ignore. No user approval of individual values is asserted. These are not interchangeable brand accents.

| Token | Value | Existing use |
|---|---|---|
| selection-fill | `#c7dbf4` | `::selection` |
| selection-ink | `#173f70` | `::selection` |
| focus-ring | `#6598d9` | `:focus-visible` |
| scrollbar-thumb | `#c5ced7` | `::-webkit-scrollbar-thumb` |
| brand-mark | `#2c4f75` | `.brand-mark` |
| connection-warning | `#b27b32` | `.connection.error .signal` |
| selected-nav-ink | `#285d9d` | `.nav-item.selected` |
| floor-outline | `#d2dce6` | `.floor-number` |
| floor-caption | `#647486` | `.floor-item small` |
| nav-note-caption | `#697786` | `.nav-note span` |
| sidebar-caption | `#677789` | `.sidebar-bottom` |
| observer-caption | `#536b82` | `.observer-tag` |
| recent-fill | `#e5f0e9` | `.state-pill.recent` |
| recent-ink | `#3c7457` | `.state-pill.recent` |
| scope-caption | `#657486` | `.scope-note`, `.main-footer` |
| scene-caption | `#5c6e80` | `.scene-footer` |
| empty-scene-icon | `#7a93aa` | `.empty-office svg` |
| count-caption | `#6a7f92` | `.count` |
| search-icon | `#748495` | `.search` |
| search-placeholder | `#68798b` | `.search input::placeholder` |
| session-avatar-ink | `#6585aa` | `.avatar` |
| failure-fill | `#f6e9e7` | `.avatar.failed` |
| failure-ink | `#a44d42` | `.avatar.failed` |
| session-caption | `#60758a` | `.session-main>span`, `.inspector-heading` |
| session-time | `#617487` | `.session-time` |
| session-chevron | `#73859a` | `.session-row>svg` |
| inspector-title | `#344a60` | `.inspector-heading h2`, `.activity-heading h3` |
| identity-avatar-ink | `#587ca7` | `.identity-avatar` |
| fact-label | `#66798b` | `.session-facts dt` |
| evidence-disclosure | `#566e86` | `.technical summary,.timeline summary` |
| history-note-ink | `#726248` | `.history-note` |
| history-note-fill | `#f6f1e8` | `.history-note` |
| activity-heading | `#62798e` | `.activity-heading` |
| timeline-dot | `#8da6bd` | `.timeline-mark` |
| timeline-failure | `#b46056` | `.timeline-mark.failure` |
| timeline-caption | `#6a7d90` | `.timeline li span:not(.timeline-mark)` |
| timeline-code | `#61768b` | `.timeline code` |
| evidence-note | `#62778b` | `.evidence-note` |
| empty-inspector-icon | `#7890a5` | `.inspector-empty` |
| empty-inspector-title | `#3b5369` | `.inspector-empty h3` |
| warning-fill | `#fff3dc` | `.error-banner` |
| warning-ink | `#74501e` | `.error-banner` |
| room-legend-ink | `#435566` | Canvas room labels |

The 4px room marker, 6px icon/detail corners and 13px identity avatar are intentional component radii. Minimum metadata size was corrected to 11px rather than exempting the old 8–10px values.


## Bounded review meeting surface

TaskBoard may expose the separately opt-in two-role experiment through a native disclosure and stacked controls. Preview the complete text version and criteria, require explicit transfer confirmation, distinguish returned speech, disagreement, partial failure and manual conclusion. Preserve observed staff identity, desktop/mobile tokens and Canvas assets; no 3D conversion. Contract: docs/design/REVIEW_MEETINGS.md.
