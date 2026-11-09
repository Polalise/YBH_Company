disposition: ship

> 2026-11-09 관리 경계: 이 심사 원문은 [같은 묶음의 작성일·범위](README.md)에 속한다. 아래 ship/fix·정적 검토·실행 수·미실행 제한은 당시 판단으로 보존하며 현재 제품/실제 휴대폰 인증으로 승격하지 않는다. 후속 공통 장면은 [모바일 방 상호작용](../mobile-room-interactions/README.md), 현재 기준은 [제품 계약](../../CURRENT_CONTRACT.md)을 따른다.

Review basis: narrow refinement of the incumbent mobile UI; no new visual-world contract, comp or quality-bar card was supplied or required for these two repairs. PRODUCT.md, src/mobile/DESIGN.md, the changed implementation, supplied browser evidence and craft-floor.md were reviewed. The desktop capture was checked only for responsive-boundary evidence, not office-asset fidelity.

## capture

All six required captures exist and are valid: portrait-360.png (360×740 CSS px), portrait-320.png (320×640), landscape-740.png (740×360), landscape-568.png (568×320), filter-open-740.png and empty-landscape.png (740×360). DPR3 accounts for their larger raster dimensions. Content and top-of-document composition match the named states. The additional regression-desktop-1280.png provides wide-layout evidence. Synthetic records are visibly labeled “검증 데이터 · 실제 세션 아님”.

The supplied browser run records six passing layout/interaction groups with errors []; regression evidence records five passing groups with errors []. This reviewer inspected those artifacts and source without rerunning browser tests or the detector. detector.json is [] from the parent's single mechanical pass. Physical-phone validation remains unverified; these are PC Chromium touch/DPR3 captures.

## fidelity

| Element | Assessment | Evidence |
| --- | --- | --- |
| TYPE | match | Incumbent Korean font stack, forest headings and readable task/state text remain. Long employee names retain the established two-line clamp. |
| MATERIAL | match | Existing raster animals and room backdrops remain; no substitute illustration, decorative physicality or new asset direction was introduced. |
| GROUND | match | Cream page, sage fields, forest text and selected controls follow the existing mobile contract. |
| Same-row image/title origins | match | 320/360 portrait captures visibly align image tops and employee-title starts despite unequal content. Source gives employee buttons explicit column/top alignment. |
| Landscape composition | acceptable adaptation | The requested short-height fix justifies the filter disclosure, horizontal card previews and inline navigation. At 740×360 the first name spans y208.39–258.77, above navigation y306; 568×320 also shows the full clamped name above navigation. |
| Portrait controls and behavior | match | Fields remain expanded. The derived disclosure state and media-hook reactivation preserve the existing project/query/selection/tab state; supplied checks cover portrait keyboard height and responsive return. |
| Expanded-filter affordance | match after fix | The same filter-open-740.png was recaptured after retargeting the current toggle button. Its chevron visibly points down; output/mobile-layout/filter-open.txt records matrix(0, 1, -1, 0, 0, 0), with project and search visible. |

## material findings

Both requested layout discrepancies are resolved in the supplied evidence. No scope-related rebuild or general recapture is needed. The single introduced P3 finish defect, the expanded-chevron selector targeting the removed summary element, is resolved in the post-fix capture. The native button's aria-expanded, aria-controls and hidden content wiring remain intact.

The open-filter view intentionally spends vertical space on the requested fields and requires scrolling to content. Portrait fixed navigation also overlays the scrolling lower card area in the supplied top viewport. Neither contradicts the two requested fixes; the landscape collapsed state now exposes the first employee name as required.

## fixes

1. Resolved: src/mobile/style.css now uses `.mo-filter-panel[data-open=true]>.mo-filter-toggle svg`. The recaptured open state visibly rotates the chevron downward and keeps both fields visible. This scoring pass reviewed only that finding and its supplied evidence; no additional defect search or detector run was performed. Remaining: clear.

## scope

Keep the incumbent cream/forest palette, animal assets, portrait form visibility, 44px action targets, compact/detail navigation and observation truth labels. This ship verdict covers the scored fixes only: same-row employee alignment and short landscape layout plus the disclosure added for it. It does not establish actual-device performance, server deployment, room seating, full-floor fidelity or unrelated assets. Planned DESIGN documentation is not treated as a missing behavior. The parent owns code changes, PR/merge and production verification.
