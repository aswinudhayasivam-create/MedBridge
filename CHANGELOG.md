# MedBridge changes

## Label reading and donation intake

- **Expiry suggestions** now follow the expiry cue, validate complete dates in either order and use month-end when the day is missing. Conflicting or illegible values stay blank. The form explains shelf life and shows ambiguous numeric dates day first with a warning, leaving the date for manual confirmation. Added parser and form regressions, including the two reported labels.

## Earlier audit

The identifiers below refer to [the original files and lines in the audit](docs/AUDIT.md).

| Area | Change and reason | Closes |
| --- | --- | --- |
| Authentication | Migrated from Spring Boot 3.5.16 and JJWT to Boot 4.2.1 and Spring Security’s Nimbus integration. Require a signed, unexpired HS256 identity with a bounded lifetime and fetch current roles from MySQL. Reject unsafe sample settings, wildcard origins and oversized BCrypt inputs. | 10, 11, 12 |
| Build | Migrated web tests and Jackson imports, updated Vite, router, jsdom and lockfile dependencies, removed unused mail and Java OCR dependencies, and enabled backend PR checks against the correct base. | 12, 20 |
| Signup | Restored the local registration route with the workflow enabled, retained guarded opt-in, assigned synthetic locations when omitted and updated Windows launcher flags. New donors can be discovered without GPS. | 02, 03 |
| Review isolation | Retired the previous database target, corrected password synchronization, replaced stale dates with a bounded database marker, aligned initialization helpers and fixed client route checks. | 01, 04, 05, 19 |
| Listing privacy and discovery | Restricted NGO label reads to discoverable inventory, omitted donor identifiers from search, joined locations and avoided repeated listing scans during approval. | 06, 16 |
| Collection | Preserved calendar expiry, aligned timestamps, locked verification state for writes and added explicit immediate or future appointments. Prevented early collection and locked-code redisplay. | 07, 08, 09 |
| Input and recovery | Require explicit approval choices. Added file, parameter and transient database responses, guarded stale filter responses, distinguished saved changes from refresh failures and retained manual entry when OCR is unavailable. | 13, 14, 15 |
| Workspace | Added medicine search, duplicate-request state, quantity units and account-scoped mark-all-read. Fixed empty collections, unknown routes, focus, labels, loading feedback and font sizing. | 17, 18 |
| Design | Replaced inconsistent themes with bundled Fraunces and DM Sans, forest green and marigold, a custom illustration and watermark, shared controls, a three-step overview and role sections. Split the large UI module into focused components. | 18 |
| Evidence | Added a Playwright and axe journey, expiry and code-window assertions, password and OCR regression checks and fresh screenshots. Replaced obsolete phase reports, reference PDFs, old screenshots and inconsistent guides with current setup, limitations, API and audit documents. Original artifacts remain in history. | 01–03, 07–08, 10, 13, 18, 20 |

## Upgrade notes

Use Java 17 and Node 24, reinstall with `npm ci`, and sign in again. The old signing algorithm may differ. The schema adds two authentication tables; local-auth initialization creates them automatically. Existing manually managed databases require the additive auth-session-migration.sql before startup. Existing profiles without coordinates need a new test account to participate in matching. The local-only picker still fills fixture login values. The optional OCR reader runs on explicit request and suggestions require confirmation.

A new isolated review uses [review-schema.sql](MedBridge-Phase-1/medbridge/backend/src/main/resources/review-schema.sql) after the base and workflow tables. Follow the [database setup](docs/TIDB-REVIEW-MIGRATION.md). No existing database was migrated or deployed. The old endpoint and credentials are not supported.

See [remaining work](docs/AUDIT.md#remaining-defects-and-ranked-work) for open defects, tradeoffs and estimates.

## Follow-up improvements

- Reservation lifecycle: donor, requesting NGO and admin may cancel open requests; accepted stock is returned exactly once and old codes are cleared. A bounded periodic sweep releases lapsed and revoked reservations.
- Retry protection: a single uploaded label identifies one submission; unchanged retries return the original ID, conflicting changes require a new upload. Orphan uploads older than one day are cleaned under the submission lock.
- Session security: database-tracked token fingerprints, explicit server logout, one-use local account recovery with a 30-day code, all sessions revoked on reset. Recovery codes are never stored in plaintext.
- Pagination: 20-record dashboard previews with independent aggregate totals; stable descending record-ID cursors and 50-row list pages. Direct photo authorization queries avoid scanning all nearby donations. The discovery list itself still requires future scaling.
- OCR: versioned same-origin Tesseract engine/model assets, progress, manual fallback, and date-relative synthetic labels.
- Main's repository ignores and prior warning about legacy seed credentials are preserved. No old branch is deleted or history rewritten.
