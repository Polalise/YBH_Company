---
version: 1
slug: "src-office-tsx"
primary_target: "src/Office.tsx"
related_targets: ["src/office/design-furniture.ts","src/office/layout.ts","src/office/floor-plan.ts","src/office/assets.ts"]
---

# Observer office: approved layout and prop contact

Mode: Experience within the existing observation workbench. The owner inspects actual session placement, selects records and changes room views. Scope combines strict approved proposal layout with the subsequent requested seated/prop interactions; existing palette, identity, evidence semantics and surrounding controls remain authoritative. Pinned authority: connected office proposal and v2 furniture, with no new comp or generated raster required.

Built truth: the all-room view uses the proposal's twelve room origins, dimensions, topology, walls and open doorways. Observer and prototype share `src/office/design-furniture.ts`; room/desk/chair origins and v2 scales, reflections, depth and pivots are preserved. The observer alone shifts developer-desk keyboard dx/dy to −1.3/−0.98 on a supported pullout tray; the prototype keeps original transforms. Previous whole-room assembly and arbitrary vector furniture are removed from the observer. Work/verification/collaboration views retain subset packing; focus uses local origin zero with unchanged internal transforms. This differs from the prototype's fixed global-coordinate focus contract.

Keep capacities: four reservations per ordinary room, six server reservations and twenty-four visible records with selected-record priority. Use every supported native front chair, commonly two ordinary seats where furnished, two server seats and two front round-table seats. Rear reservations remain standing at outer approaches. Reading/typing requires compatible visible props and eligible observed tool activity; tables, lounge seats and tablets stay calmly seated. Retain reachable waiting positions, selection, overflow access, camera memory, checked fractional connectors and the two-traveler limit.

Five study PNGs retain original 2x frames and DPR1/2 scale/pivots. ContactMotion smoothsteps approach/exit over 280ms and holds navigation while leaving a chair; reduced motion/disconnection snap. Ground positions and lifted seated sprites are separate: the selection ring stays on the floor and seated actors have no extra actor shadow. Calm sitting bridges work-frame decode; rear walking falls back to rear idle. Fox calm sitting uses native static type-0 without a dedicated sit asset. The dimensioned keyboard tray samples existing desk PNG texture and shows metal supports. No new generated asset ships. Anatomical sitting/bending, rear seated frames, universal hand-contact and crowd traffic remain unclaimed. Prototype cast/trips remain synthetic and isolated from observer APIs/database.

Evidence: `docs/design/layout-phase1/README.md` and its captures/verification JSON record 144 passing tests, type/build checks and isolated HTTP/SSE fixture regressions. Independent fresh finish review returned ship for layout-only scope without material fixes. Existing mobile status-caption overlap remains a follow-up defect, not a system rule; server-mobile is intentionally a Canvas crop, with full surrounding UI shown in desktop/mobile captures.

Contact evidence: docs/design/interactions/{verification,transition,regression}.json and screenshots record 149 tests, type/build checks, isolated HTTP/SSE twelve-room/browser coverage, 64 species×contact-family cases, mobile and continuous leave/walk/arrive. Independent review requested typing-contact correction; its verdict pass scored that sole finding resolved and returned ship at fix-list scope. This is not a universal anatomical-contact approval.
