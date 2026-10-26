---
version: 1
slug: "src-office-proposal-tsx"
primary_target: "src/office-proposal.tsx"
related_targets: ["src/office-proposal.css","src/proposal/layout.ts","src/proposal/scene.ts"]
---

# Office proposal extension

Mode: Experience with native workbench controls. This is a narrow extension of the established office and approved v2 room assets, not a new visual identity or a new concept selection round.

The owner inspects one continuous office floor, focuses any of twelve rooms, toggles synthetic occupants and route overlays, pans/zooms, and previews a single entrance-to-workstation trip. Existing cool white/blue application chrome and warm oak/cream scene materials remain authoritative. Overview and focus share exact global furniture, actor and station coordinates; only framing changes. The primary composition is a large floor with central meeting area, peripheral work rooms and entry-side briefing/lounge/waiting rooms.

Quality bar: actual PNG furniture, supported boards, aligned seated actors and native facing; physical wall/door drawing and collision use the same segments; all 38 trips connect entrance, corridors, an open doorway and a room station; no activity or attendance claim. All controls work by keyboard and on a 390px viewport. Loading failures offer a retry. No observer, SQLite, task dispatch or live state is used.

Build path: code-led, pinned world, direction key office-proposal-v1. No new comp required: v2 assets and the existing connected-floor spatial organization are the authority. Animation is one bounded synthetic trip and respects reduced motion. Remaining scope: continuous hand contacts, rear seated poses, multiple-agent traffic and production app integration are not part of this proposal.

Built truth: `/office-proposal.html` and the bundled offline `docs/design/office-proposal/preview.html` use the same source and 46 PNG assets, including five previously generated v2 furniture assets. All 38 workpoints retain approach routes through open 1.6u doorways; shared wall segments drive drawing and collision checks. The UI exposes the selected room's first workpoint route and one cat's pause/resume/arrival example, with no duplicate occupant. Cat/rabbit figures remain explicitly synthetic.

Controls: drag or arrow-key pan, 65–300% relative zoom, fit/Escape, room focus, occupants and paths, loading-error retry, and fitted 2560×1800 PNG export preserving display toggles. Up to 620px, the overview includes a wrapping two-column number/name/purpose guide below Canvas, alongside the horizontal room directory. Reduced motion skips travel to arrival and removes transitions. No all-species hand-contact, crowd walking, observer or production-integration claim is established.

Finish evidence: desktop, mobile, mobile-overview, development and server-route captures live in `docs/design/office-proposal/`. The independent full review's mobile number/name-key finding was corrected with the wrapping guide; its verdict pass scored that finding resolved and returned ship at that fix-list scope.
