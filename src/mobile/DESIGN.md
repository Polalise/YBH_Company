---
name: DevSpace Office Mobile Observer
description: Real observation data in a warm miniature office and employee detail interface.
colors:
  ink: "#123d35"
  ground: "#f7f5ee"
  muted: "#526358"
  line: "#d8ded1"
  field: "#eeeee4"
  activity: "#eaeee4"
  selected-surface: "#e8eddf"
  selected-border: "#28704b"
  active-dot: "#268046"
  input-dot: "#9b6715"
  failure-dot: "#b53c2f"
  unknown-dot: "#858a7b"
  focus: "#327d64"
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
  employee-title:
    fontSize: "21px"
    fontWeight: 750
    lineHeight: 1.4
    letterSpacing: "-.025em"
  task:
    fontSize: "14px"
    lineHeight: 1.5
  state:
    fontSize: "13px"
    fontWeight: 650
  location:
    fontSize: "13px"
    lineHeight: 1.5
rounded:
  surface: "12px"
  field: "8px"
  notice: "9px"
spacing:
  compact: "4px"
  row: "12px"
  gutter: "18px"
components:
  selected-mode:
    backgroundColor: "{colors.ink}"
    textColor: "white"
    rounded: "10px"
    height: "44px"
  project-field:
    backgroundColor: "{colors.field}"
    textColor: "{colors.ink}"
    rounded: "{rounded.field}"
    padding: "7px 11px"
    height: "44px"
  activity-row:
    backgroundColor: "{colors.activity}"
    textColor: "{colors.ink}"
    rounded: "{rounded.surface}"
    padding: "12px 9px"
---

# Design System: Mobile Observer

## Overview

**Creative North Star: "A warm miniature office grounded in observed work"**

This contract applies only to `src/mobile/`, the actual observation UI selected by `App.tsx`. It inherits the root product's Korean language, bright miniature office, animal identity and evidence-before-state principles. It does not replace root `DESIGN.md`. The separate `src/mobile-proof/` contract remains a synthetic composition proof.

Approved employee-detail and compact-timeline directions become a cream/forest interface around native raster animals and furniture. Sessions, project filters, selected identity, connection and observation data come from the parent application. Compact mode presents selected/recent work; employee detail, manual tasks and history remain distinct navigation destinations.

**Key Characteristics:**

- Tactile miniature artwork framed by quiet cream and sage surfaces.
- Real-session identity preserved from scene or event selection into details.
- Work purpose, state, provenance and unknowns expressed with DOM text.
- Reading and manual task management remain separate from agent execution.

## Colors

Forest provides primary text and selection; cream and muted sage support the images and information.

### Primary

- **Ink:** primary text, selected viewing mode and current navigation item.
- **Selected border:** stronger inset employee selection and appearance-control accent.
- **Focus:** consistent keyboard focus across controls and selected-work detail.

### Neutral

- **Ground:** mobile page and fixed navigation.
- **Muted / line:** supporting text and dividers.
- **Field / activity / selected surface:** project/search controls, event rows and employee evidence.

Active and processing dots share green. Input waiting uses amber, failure red, unknown gray-green. State labels provide meaning beyond hue.

**The Evidence Before Color Rule.** Derive state from the shared mobile classifier; never paint Work metadata, stale records or recovery projections as active work.

## Typography

The existing Pretendard and Korean fallback stack serves this UI. Headline, employee-title, body, task and state roles use the frontmatter values.

Section titles use (23px), selected-work headings (18px), activity titles (16px), metadata/provider/navigation (11–12px). Below (350px), page headlines become (24px), employee names (19px) and brand (17px). Task and location/state sizes remain unchanged. Names clamp to two lines and card task summaries to three; full selected-work evidence wraps.

**The Readable Work Rule.** Preserve task and location/state sizes on narrow screens. Keep full evidence available in the selected employee section instead of shrinking labels to fit cards.

## Layout

The app uses this UI at width (680px) or less, or at width (1024px) or less when touch points are present or the primary pointer is coarse. Mobile/desktop media changes settle for (75ms). The page remains centered at maximum width (680px), minimum height (100dvh), with padding (22px 18px 105px). Below (350px), side gutters become (13px).

Order: identity/connection header, project and search controls, compact/detail switch, notices, state-aware title, current panel. Compact uses an office scene at aspect ratio (350/300), real state counts and five recent activities. Detail uses two equal columns with (12px 10px) gaps, initially eight cards and an eight-card load-more increment, preserving selected visibility. History shows up to thirty-five non-progress events. The manual board mounts after first visit and remains a separate hidden panel when inactive.

Employee cards start their contents at the top of each equal-height grid row. In the default vertical card, the portrait cannot shrink and the information follows immediately below it; differing title, task or location lengths must not vertically center a shorter card's contents. Portrait and title starts therefore align across the same row without reserving a fixed text height.

Within the mobile UI, width at least (540px) and height at most (500px) enables the short-landscape layout. It uses top padding (10px), bottom padding (85px), and a header row with a (140px) filter-button column. Connection refresh help occupies the header row, with ellipsis when needed. Project/search controls initially collapse behind “필터·검색”; opening them spans the available width and places the two fields side by side. The view switch and main content follow directly. Cards retain two columns but place an (80px) portrait beside top-aligned information, with (18px) employee names and (23px) page headings. Bottom navigation uses inline icon/label pairs and minimum (44px) targets, with bottom safe-area padding retained.

The short-landscape media condition is read initially, updated directly on its media change event, and resynchronized when the React Activity tree becomes visible again; it has no (75ms) settle delay. Outside that condition the filter fields are always expanded and the toggle is hidden, including a narrow portrait viewport shortened by a keyboard. Rotation and responsive reactivation preserve project/search values, selected session and current tab; the filter's explicit open choice remains local component state.

Missing-place sessions use a separate waiting strip below the room canvas and before counts. It displays at most three people, prioritizes the selected session, and links the remainder to employee detail. Only the selected record or recent active records enter this strip; selected stale/recovery records remain explicitly labeled and static. Work metadata stays outside both the strip and room canvas. Detail cards use the same neutral seating treatment for missing-place sessions; known and manually assigned rooms retain their existing presentation.

Fixed bottom navigation shares the page width and reserves the device bottom safe area. Its four items use `aria-current` from actual tab state. Scene/event selection focuses and scrolls to the same employee's selected-work section.

**The Same Session Rule.** Titles, appearance, workroom, state and targets follow the selected session ID across the scene, event list and employee detail.

## Elevation & Depth

Interface elevation is tonal: flat rounded surfaces, fine borders and inset selection strokes. No page-scale decorative shadow is added here. The scene uses existing architecture, a separate chair behind the actor, a native character sprite, then a coherent foreground desk.

A compact scene shows at most three distinct workrooms with selected-session priority, excluding Work metadata; it does not show a complete connected floor or imply all sessions are physically present. Reading/review use the reading station, executing its operator station, editing/testing the developer station; other purposes use a neutral station. Neutral stations have no forced desk or action cycle.

Native cat/rabbit/dog/bear portraits and sprites use mobile-v1 assets; other supported appearances reuse full-v3. Room backgrounds are separate from portraits. Generated source files and catalog hashes retain provenance. Rejected paired workstation atlases are not registered-layer successes. Production seating precision, complete isometric floor fidelity and actual-phone performance are not established by this contract.

Motion follows observed eligible tool activity, not a perpetual decorative loop. The action step is (420ms), scheduled by a timeout and a single animation-frame callback. No continuous frame loop is scheduled when no actor can animate. Reduced motion, disconnection, hidden document, offscreen scene and loading/error states stop action cycles. Processing in known rooms keeps its existing static pose; missing-place processing uses authored floor-sitting thinking frames in the separate waiting strip and detail cards. Resize redraws framing without restarting activity.

Waiting artwork composites a contact shadow, sage cushion and native-alpha animal as separate layers. Cat, rabbit, dog and bear use authored (256px) sit artwork and three thinking frames; the other twelve appearances preserve their own static art. Only the shared classifier's processing state enables the thinking sequence. Its frame order is (0→1→0→2), held for (2600/160/2200/650ms). Reduced motion, hidden document, offscreen portrait, connection loss or any employee-picture failure stops the sequence. The seating is a state visualization, not a physical room, rest inference, private thought access or persisted stage change.

## Shapes

Recurring content surfaces have modest rounded corners; fields are slightly tighter. Portraits and backdrops clip together inside a card while identity and state stay readable below. Selection strengthens an inset stroke rather than lifting the card. Dots remain circular and paired with state words.

## Components

### Controls and navigation

Project select, search, mode controls, scene labels, zoom and principal actions have minimum (44px) targets. Keyboard focus is a (3px) outline offset by (3px). Existing Lucide icons accompany visible labels or accessible names. Zoom is bounded to (85–130%) and affects framing.

The short-landscape filter is a controlled button with `aria-expanded` and `aria-controls` pointing to the field group. The group uses `hidden` while collapsed so its fields leave keyboard navigation. A selected project or nonempty search adds an applied-filter dot and “적용 중” to the button's accessible name. Collapsing changes field visibility only; it does not clear values. Its chevron rotates to reflect the expanded state, without a timed transition.

The header connection refresh is a (44px) square field-toned button with (10px) corners, an accessible name and a busy state. A stable status line below the header announces busy, success and failure feedback without shifting the controls. Its busy icon rotates once per second; reduced-motion preferences and the in-app motion control stop rotation.

### Employee and evidence

Cards preserve provider, actual session title or ID suffix, state, task and work-purpose location. Selected evidence shows observed targets, timestamp, manual/command stage provenance, existing public-progress details and technical metadata. Appearance selection is display-only browser storage. Target links accept HTTP/HTTPS and use the existing referrer protections.

### State and location

Work is explicitly “대화 목록 · 실행 미확인” with unconfirmed work location; it stays out of compact activity animation and active counts. Disconnection means “활동 확인 대기”. Recovery projections show “기록 재확인 중” and “작업 위치 재확인 중” in the static missing-place waiting presentation, not confident seated work.

The classifier distinguishes stale history, interruption, input waiting, last failure, response returned, active tools, processing and unknown. Location derives from work purpose: manual stages say “수동 지정”; current eligible activity says “에서 작업 중”; otherwise a known place is “마지막 관측”. Event locations derive from each event's activity/stage, not the session's latest room.

### Loading, errors and recovery

The parent snapshot→SSE connection has a (10s) startup deadline through first SSE snapshot. Last received data remains available on error; reconnect is explicit and mobile visibility/online/bfcache return triggers resynchronization. Parent scene recovery owns the latched failure and attempt counter so switching responsive layouts does not silently clear a failed scene. Only explicit scene retry clears its failure and increments its cache-busting attempt.

Header connection refresh fetches the latest snapshot and replaces the shared SSE without navigation, preserving project, search, selected identity, current tab, manual drafts and scroll. Repeated taps are guarded while connecting or busy. Success feedback lasts (3s); failure permits explicit retry. This refresh does not restart the observer server or clear image-recovery state.

Scene image requests and architecture metadata fetches have (10s) loading deadlines. Portrait/background/thumbnail requests also have a (10s) timeout and readable fallback; image failure does not remove work information. Scene and employee-picture retries are separate from reconnect. A successful image load proceeds through decode; the image loading timer is cleared on load, so this is not a claim that every browser decode is bounded by the same deadline.

The observation clock updates while visible every (5s). Connection, Work-catalog errors/staleness, parse errors, missing targets and empty/search states have distinct explanatory text. The footer explains the recent two-minute evidence window, work-purpose room metaphor, lack of process/completion guarantees and absence of additional model calls.

### Manual task panel

Reuse the existing TaskBoard contract and server writes. Local task edits are manual records, never remote agent dispatch or approval. The mobile surface preserves drafts by retaining the visited board panel while navigating other tabs.

## Do's and Don'ts

### Do:

- **Do** derive counts, place and state from real session/event inputs.
- **Do** keep Work, unknown, disconnected and projection-recovery states distinct.
- **Do** retain selected identity and readable work evidence across tabs.
- **Do** preserve parent-latched scene failures until explicit retry.
- **Do** stop animation when evidence or visibility cannot support it.
- **Do** preserve native asset provenance and explicit visualization limits.

### Don't:

- **Don't** reuse synthetic proof claims as actual observation evidence.
- **Don't** equate a room metaphor with physical presence or process survival.
- **Don't** show Work listing refresh as tool execution.
- **Don't** turn manual records or public progress into automatic work execution or private thought access.
- **Don't** describe all production seating, full-floor fidelity or actual-phone performance as completed by this design contract.

Not canonized: unresolved production seating/full-floor/real-device limitations; small metadata sizes and inherited system-font fallbacks are implementation context rather than a new display or body-text standard.

추가 구현 계약: App은 한번 방문한 모바일 트리를 React Activity hidden 상태로 보존한다. 모바일→데스크톱→모바일 경계에서도 미저장 작업 입력을 유지하며 숨겨진 효과를 정리한다. 페이지 새로고침 보존이나 초안 자동 저장은 제공하지 않는다. 장면 이름/장소 라벨은 최대 확대에서도 가로22..78%와 세로 하단48px 제한(별도60px 줌 제어 영역) 안에 남겨 가림을 막는다. 모바일 작업 보드 primary button은 #225d45 배경에 #fff 글자를 쓴다.

대칭 전환 보존: 데스크톱에서 시작한 미저장 한글 초안도 desktopVisited와 React Activity로 desktop→mobile→desktop 전환 후 유지한다. 각 화면의 초안은 독립적이며 서버 자동 저장이나 화면간 초안 병합은 하지 않는다. 숨겨진 desktop Office 효과를 정리하고 다시 표시할 때 재시작한다.
