# Child Vaccine Planner v2 · Phase 3 preview and rollback

## Release candidate

Use the approved Phase 2 r3 release as the starting point. The Phase 3 shell revision is `bd-child-vax-public-phase3-r1`. The changed-files package overlays Phase 2 using repository-relative paths. The complete package includes the project, source, tests, reference images, specifications and retained public QA fixture. Neither ZIP contains a browser profile or a family's records.

## Prepare the preview

1. Retain the released Phase 2 complete package and identify the exact Phase 2 production commit for rollback. Compare the downloaded Phase 3 ZIP's SHA-256 with the delivery report. PowerShell supports `Get-FileHash -Algorithm SHA256 -LiteralPath <zip-path>`.
2. The owner creates `v2-phase3-preview` from the approved release on `main`. Unzip the changed-files package into a local staging directory and upload its contents to the branch at the matching repository paths. Keep the existing Pages output directory (`site`), Functions and build configuration.
3. The owner commits the preview and opens the resulting Cloudflare Pages preview URL. Preview and production have separate browser storage. Validate with synthetic children and backups. Never upload vaccination backups to the source repository. People preserving their own records should download and retain a verified family backup on their own device before an update.
4. Check English and Bangla on desktop, Android Chrome, mobile Safari and an installed PWA. Exercise keyboard and screen-reader navigation, enlarged text, dark and light modes, Vaccine Centres, switching and the vaccine-details modal. Confirm the child label and programme on the Dashboard match the chart. Change a synthetic actual date and a planned override, then verify the chart and Dashboard agree. Confirm a completed visit without an administration date stays completed.
5. Check empty and migration-pending states, Save/Discard/Cancel and family/child restore using synthetic data. Check the five-item limit, day-30 boundary, review list, safe return to chart and two-child isolation. Verify the two Dashboard assets are present in the r1 cache. Close older tabs, reopen the preview offline and open the Dashboard. When checking an upgrade, use successive builds on the **same origin**.
6. Owner UAT and explicit approval are required before a pull request to `main` and a production release. Retain both versioned packages through the release.

## Roll back application code

1. If clinical dates differ from the chart, a child sees another child's results, or offline installation fails, stop the rollout. Preserve any available family backup before changing the deployment. Close other tabs and installed windows for the affected origin.
2. The owner restores the entire known-good Phase 2 commit or Pages deployment on the **same origin**. This returns the HTML, scripts, styles and service worker to their matching revisions. A changed-files overlay alone will leave Phase 3-only files on disk.
3. Reconnect and reopen the app, allow the restored worker to take control, then reload. Verify the active worker uses `bd-child-vax-public-phase2-r3`, the Phase 2 navigation appears, and the same selected child, vaccination history and backup options are available. Recheck offline after the online update.
4. Leave browser site data intact. Rolling back application code preserves the existing family/legacy format. It cannot undo a deliberate deletion, restore or edit. For record recovery, use the owner's retained pre-change backup through the existing local preview and explicit confirmation flow. An older tab can still write under that tab's original rules.

Dashboard values depend on the device clock interpreted in Asia/Dhaka. A backgrounded or offline device may need to return to the foreground or reconnect to receive the new shell. Only public app resources enter the service-worker cache.
