# U011 twelve-room visual review — 2026-11-01

This is a bounded synthetic desktop review, not completion of U011. Its acceptance still requires a fixed OS/browser/font/DPR/time baseline, screenshot differences and manual difference judgement without automatic golden replacement.

Base: main `d56687a2a969988c49bc64ce08ca8abaee67204c`. Browser audit/capture source: `f68d270c69cceaac1288413ee5dfb5b2c4f4e75d`. Application code and built application assets match the preceding validated U008 tree; this work changes verification tooling/documentation only. Existing dist was reused; capture is not an independent build certification.

## Executed automatic checks

`scripts/verify-room-visuals.js` is an explicit Playwright CLI run-code function. Pass `{base, fixtureId, rooms}` from an owned `createLibraryRuntimeFixture` server and the canonical `contactFixtureRoomIds`. It refuses production/remote ports and an unidentified fixture. It creates/closes its own context, blocks off-origin browser requests, and returns data only; it does not write or replace golden images.

All 12 canonical rooms passed: expected synthetic count (six executing, four elsewhere), synthetic IDs and room membership, unique station occupancy, finite in-viewport anchors, positive room geometry, nonblank colored canvas, DPR-backed canvas dimensions and no document horizontal overflow. These are coarse layout/rendering/meaning checks, not proof of every contact pixel or collision-free travel path. Fixture rooms meeting/lounge/quota are explicit presentation scenarios, not inferred attendance/rest/quota evidence.

Audit environment: Chromium `156.0.8078.74`, 1800×1300 CSS viewport, DPR 2, ko-KR locale, UTC timezone, reduced motion. Clock was not frozen; OS build/fonts were not pinned. The separate existing U008 capture adapter fixes viewport/DPR and enables reduced motion, but does not pin the audit's locale/timezone/browser version, so do not treat these as identical golden environments.

Sequential per-room U008 captures recorded 62 PNGs: 12 room views and 50 occupied actor closeups, phases disabled. All 12 integrity-only sidecars validated (16 files each except executing: 18), rights unknown. Fifty occupied actor placements are not the canonical 40 workpoints: waiting placements are included and some workpoints are not exercised.

Related fixture/rig/layout/navigation/compositing/surface regressions: 36 passed, zero failed (`output/p0/u011-related-tests.log`). Document register (870 files / 2079 links), 88-item backlog / 13 source hashes and current-contract consistency passed. These support existing invariants; they do not certify unexecuted visual cases. No application code changed, so the preceding 401-test/type/build result remains historical evidence for the identical application source, not a newly executed full-suite result at this audit commit.

## Direct image inspection

An agent directly inspected all 12 room PNGs through the image-view tool, checking room fit, visible occupants, furniture identity/occlusion, missing art and obvious clipping. These are visual judgements, separate from automated checks; no external human approval or approved golden baseline is claimed.

| Room | Direct room-image judgement |
|---|---|
| reading | Bookshelves and two reading desks visible; seated/standing occupants distinct |
| editing | Two computer desks, seated occupants and waiting occupants visible |
| input | Briefing desk and board visible; four occupants distinct |
| planning | Four occupants around a meeting table; board visible |
| searching | Kiosk and reference desk visible; four occupants distinct |
| executing | Two racks, workbench, console and two computers visible; six occupants distinct |
| review | Review desk and board visible; four occupants distinct |
| testing | Computers, rack and board visible; four occupants distinct |
| meeting | Four seats, meeting table and board visible; presentation fixture only |
| production | Drawing desk and board visible; seated and standing occupants distinct |
| lounge | Two armchairs and coffee equipment visible; presentation fixture only |
| quota | Four seats around a table visible; no actual quota inference |

Additionally inspected six closeups: reading-shelf, searching-search, executing-rack-1, executing-bench, production-design-desk, lounge-coffee. No actionable defect was found in these inspected static samples. The other 44 closeups were captured and hash-validated, not individually visually approved. Background neighbors partially clipped by a closeup crop are not a whole-room clipping failure. This review does not certify animation continuity or all hand/prop contacts.

## Preserved evidence and limits

Image hashes and the exact individually viewed subset are preserved in `manual-image-review.json` beside the run report.

Local run: `output/playwright/u011-a24c6c63-93ff-4f4e-be4d-36a8955c73fd/u011-run.json`; room-specific capture reports, PNGs and sidecars are inside that dedicated root. `output/p0/u011-runner.log` records progress; the owned fixture and all owned CLI sessions closed. Earlier outputs, public assets, user attachments and other candidates were preserved. No user session store, collector, operational DB/server or external model was used.

These ignored local artifacts are retained locally; they are not distributed by this document. Preserve them before cleanup. Source identities and hashes are in the per-run requests/sidecars. A missing local artifact is not a passed check.

Remaining: approved fixed-environment golden baseline; repeat capture and difference-image review; all animation phases/species/directions/workpoints/occupancy and movement combinations; empty/error/mobile responsive scenarios; physical devices; long-duration/performance and actual storage/power-loss acceptance. Existing unit regressions support geometry/contact/path invariants separately and do not replace this missing visual coverage. Keep U011 and related incomplete issues open.
