---
version: 1
slug: "src-office-tsx"
primary_target: "src/Office.tsx"
related_targets: ["src/office/design-furniture.ts","src/office/layout.ts","src/office/floor-plan.ts","src/office/assets.ts"]
---

# Observer office: proposal layout phase 1

Mode: Experience within the existing observation workbench. The owner inspects actual session placement, selects records and changes room views. Latest scope is strict implementation of the approved proposal's layout only; existing palette, identity, evidence semantics and surrounding controls remain authoritative. Pinned authority: connected office proposal and v2 furniture, with no new comp or animation brief.

Built truth: the all-room view uses the proposal's twelve room origins, dimensions, topology, walls and open doorways. Observer and prototype share `src/office/design-furniture.ts`; all individual v2 item keys, coordinates, dx/dy, scales, reflections, depth and pivots are preserved. Previous whole-room assembly and arbitrary vector furniture are removed from the observer. Work/verification/collaboration views retain subset packing; focus uses local origin zero with unchanged internal transforms. This differs from the prototype's fixed global-coordinate focus contract.

Keep current capacities: four reservations per ordinary room, six server reservations and twenty-four visible records overall with selected-record priority. Seating remains the first ordinary worker, two server computer workers and two front shared-meeting workers. Other reservations use reachable waiting positions. Chair approaches remain movement goals; arrived seated artwork and its shadow, selection ring, status anchors and hit area follow registered seat coordinates/offsets. Fractional A* goals require a clear final connector. Retain the two-traveler limit, final placement for large updates/reduced motion, camera memory, real session selection and overflow access in the roster.

Five study PNGs use their original 2x frames at DPR1/2 with stable scale/pivots and explicit loading retry. No pixel edits or all-species contact approval are established. Additional chair use, new work behavior, rear seated poses, hand-contact animation and crowd traffic remain outside phase 1. Sharing layout does not connect the isolated prototype to observation APIs or a database; its labeled synthetic cast and scripted trip remain prototype-only.

Evidence: `docs/design/layout-phase1/README.md` and its captures/verification JSON record 144 passing tests, type/build checks and isolated HTTP/SSE fixture regressions. Independent fresh finish review returned ship for layout-only scope without material fixes. Existing mobile status-caption overlap remains a follow-up defect, not a system rule; server-mobile is intentionally a Canvas crop, with full surrounding UI shown in desktop/mobile captures.
