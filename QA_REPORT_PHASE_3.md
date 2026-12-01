# Child Vaccine Planner v2 · Phase 3 local QA

**1 December 2026 · Local regression passed.** The owner supplied the verified Phase 2 r3 baseline. All tests used synthetic records. The current public shell is `bd-child-vax-public-phase3-r1`. Physical-device, assistive-technology and hosted preview acceptance remain open.

## Executed tests

| Local invocation | Result and evidence |
| --- | --- |
| `node --test tests/backup-phase1.test.mjs tests/profiles-phase2.test.mjs tests/dashboard-phase3.test.mjs` | 19 passed, 0 failed, 0 skipped. Includes original engine reproduction, file round trips, strict validation, safe writes, sources for migration, family isolation and selector tests. |
| `node --test tests/dashboard-phase3.test.mjs` | 4 passed in the final focused rerun. The six frozen case records yielded all 93 expected rows with matching identities/order, effective dates, date sources and original bilingual warning strings. |
| `node tests/browser-phase1.mjs --phase2 --dashboard-only` | Passed. No-child and migration states, current programme, 5-item cap, independent attention, child switching, completion edit, pending edit, storage failure, stale tab, external deletion, damaged family, engine unavailable and offline reopen. Enter activates the shortcut, focus reaches the Dashboard heading and Tab reaches the chart action. The Chromium accessibility tree exposed a named heading, status region and named chart links. |
| `node tests/browser-phase1.mjs --phase2` | Passed. Verified explicit migration, legacy conflict/recovery, no duplicate migration on reload, child isolation, DOB warnings, completion/actual/override/product changes, Save/Discard/Cancel and quota failure. Checked Dashboard context around writes, imports and restores. Family/child downloads, both legacy import formats, cross-tab conflict, deletion, offline calendar/PWA and historical rollback checks passed. |
| `node tests/browser-phase1.mjs --phase2 --navigation-only` | 3 groups passed. Friendly duplicate profile names, ten desktop/More links in order, nested navigation, government/private Centres and offline fallback. Tested install action availability, 30-day dismissal, refresh, simulated installed mode and denied preference writes. |
| `node tests/browser-phase1.mjs --phase2 --ux-only` | Passed. First-child discovery, My Children, chart switching and offline navigation. 12 modal cases covering three viewport heights, safe areas, enlarged text, last paragraph, Close/Escape and focus return. |
| `node tests/browser-phase1.mjs --phase2 --dashboard-upgrade` | Passed. On one origin, a real r3 worker and synthetic saved family upgraded to r1. Both Dashboard assets were installed before the first offline Dashboard visit. Rolling the application back to r3 restored the old UI with the same selected child and identical family and legacy key values. |
| `node tests/browser-phase1.mjs --historical-phase1` | 11 historical groups passed against the retained Phase 1 site, including archived v1.10 tab interference, real two-tab conflicts, failed writes, recovery/export/restore, DOB correction, 32 responsive combinations, precaching and unavailable Web Locks. |

The browser harness uses isolated Chromium profiles and a loopback HTTPS origin. For reproduction, supply the existing harness variables `CVP_TEST_PFX` (base64 ephemeral local PKCS#12 with empty passphrase) and `CVP_PHASE1_SITE` (the retained `.qa-phase2-baseline` directory). The upgrade test also needs `CVP_PHASE2_SITE`, a separate released Phase 2 site or its changed-site overlay. The historical browser and archived-engine tests use `CVP_V110_SITE`, an independent archived v1.10 public site. No real browser profile, remote branch or production origin is needed.

## Data and safety evidence

- The selector uses the controller's validated selected-child snapshot, existing schedule rows and a single Asia/Dhaka civil date. Tests cover midnight, leap day, due today, days 1/30/31, just-past dates, tied dates, duplicates, hidden history, grouped visits and warnings beyond the five dated slots.
- Completed without an actual date stays completed. Actual administration and clinician-confirmed planning remain distinct. Warnings that make a date unreliable remove an incomplete row from the dated timeline. Other significant warnings remain in the attention list, including those on completed rows.
- The browser test captures the exact raw strings for `cvp-profiles-v1`, `vax-combined-blank-v4` and `vax-combined-blank-v3`. It also instruments clinical `setItem`, `removeItem` and `clear` calls. Viewing, language/theme changes, focus/visibility refresh, scrolling, chart navigation and offline reopening yielded zero clinical writes. The visible-day timer refreshed counts after simulated Dhaka midnight.
- A failed or pending edit, stale storage, damaged data or deleted selection hides the previous results. External writes were made by a separate synthetic tab. User actions that intentionally save or migrate records were checked separately.
- Dashboard layout passed at 320, 360, 390, 393, 412, 600, 767, 768 and 1280 CSS pixels in Bangla/English and both themes (36 combinations). Checks cover text bounds, horizontal overflow, 44px link targets and 150% root text at 320px. The chart's existing accordion and button-spacing regressions also passed.

## Release boundary

No outstanding automated failures or skipped unit tests. Physical Android/iOS, Safari/WebKit, actual installed-device behaviour, spoken output from VoiceOver/TalkBack/NVDA, and hosted preview/production were not tested. Device clock accuracy affects day classification. Close older application tabs when switching releases. Owner preview acceptance and a backup/rollback review are required before a release.

## Changed-file inventory

| Area | Repository-relative paths |
| --- | --- |
| Application | `site/index.html`, `site/assets/profiles-ui.js`, `site/assets/ui-v1.6.js`, `site/service-worker.js` |
| New Dashboard assets | `site/assets/dashboard.js`, `site/assets/dashboard.css` |
| Existing test harnesses | `tests/browser-phase1.mjs`, `tests/browser-phase2.mjs`, `tests/navigation-phase2.mjs` |
| New tests | `tests/dashboard-phase3.test.mjs`, `tests/browser-phase3.mjs` |
| Release documentation | `CHANGELOG.md`, `QA_REPORT_PHASE_3.md`, `DEPLOY_PHASE_3.md` |

Both release archives use repository-relative paths. The delivery report supplies SHA-256 checksums. Only the owner undertakes preview and release actions.
