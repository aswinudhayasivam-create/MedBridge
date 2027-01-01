# MedBridge API

All data is synthetic. Use JSON except for photo uploads. The local browser checks the loopback capability before login. A dedicated review build checks its own capability before sending credentials or tokens. Authentication uses email and password, with no invitation key. Send the returned token in the Authorization header using the Bearer scheme. Roles, verification and active token fingerprints are checked in the database.

| Method | Path | Access |
| --- | --- | --- |
| GET | `/api/health` | Liveness only |
| GET | `/api/auth/local-mode` | Local capability and registration flags |
| GET | `/api/auth/review-mode` | Review capability and expiry |
| GET | `/api/review/ready` | Active review and database readiness |
| POST | `/api/auth/register` | Opt-in local only. Send name, email, password and role DONOR or NGO. NGOs add orgName, licenseNo and serviceArea. Omit both coordinates for the test area. |
| POST | `/api/auth/login` | Email and password. Returns token, tokenType, expiresInSeconds and user |
| GET | `/api/auth/me` | Current profile |
| POST | `/api/auth/logout` | Revokes presented session |
| POST | `/api/auth/recovery-code` | Local individual donor/NGO only; `{password}`; returns single-use code and expiry |
| POST | `/api/auth/recover` | Local only; `{code,password}`; consumes recovery code, resets password and revokes all sessions |
| GET | `/api/roles/donor`, `/api/roles/ngo`, `/api/roles/admin` | Matching role required. NGO must be verified. |

## Shared fictional workflows

| Method | Path | Server permission / action |
| --- | --- | --- |
| GET | `/api/demo/summary` | Current account summary. administrator additionally receives account/audit overview |
| GET | `/api/demo/medicines` | Owning donor's records or admin screening records |
| POST | `/api/demo/medicines` | Donor, valid owned photo, explicit confirmations, sealed/declaration, >=3-month expiry |
| GET | `/api/demo/medicines/{id}/events` | Owning donor or administrator |
| POST | `/api/demo/photos` | Donor. multipart PNG/JPEG <=1 MB, bounded dimensions, re-encoded without metadata |
| GET | `/api/demo/photos/{id}` | Authorized owner/reviewer/eligible associated viewer |
| POST | `/api/demo/medicines/{id}/review` | Administrator. `{approve, note}` |
| GET | `/api/demo/browse?radius=10&months=0&category=` | Verified NGO. approved, available, unexpired, <=10 km. no exact home coordinates |
| POST | `/api/demo/medicines/{id}/requests` | Verified NGO. `{quantity, note}`, available quantity and duplicate checks |
| GET | `/api/demo/requests` | Owning donor/requesting NGO or administrator |
| POST | `/api/demo/requests/{id}/decision` | Owning donor. `{approve, note}`, transactional reservation |
| POST | `/api/demo/requests/{id}/cancel` | Owning donor, requesting NGO or administrator; `{note}`; idempotent cancellation of pending/accepted request |
| GET | `/api/demo/accounts` | Administrator only, paged account list |
| POST | `/api/demo/requests/{id}/schedule` | Owning donor. Send `{when, note}` within seven days in IST or `{immediate: true, note}` for now |
| GET | `/api/demo/requests/{id}/code` | Owning donor only, no-store. never share in public documentation |
| POST | `/api/demo/requests/{id}/collect` | Verified requesting NGO. `{code}`, expiry/five-attempt limit/repeat-completion checks |
| POST | `/api/demo/ngo-application` | NGO's fictional application/reapplication |
| POST | `/api/demo/ngos/{id}/review` | Administrator. `{approve, note}`, fictional verification/rejection |
| GET | `/api/demo/notifications` | Current account only |
| POST | `/api/demo/notifications/{id}/read` | Notification owner only |
| POST | `/api/demo/notifications/read-all` | Marks only the signed-in account’s notifications as read |

Medicine payload fields: `name`, `form`, `category`, `quantity`, `unit`, `expiry`, `batch`, `photoId`, `photoConfirmed`, `sealed`, `storage`, `declared`. The UI is the reference caller. Never send real prescriptions, addresses or patient data. Photo assistance reports `ocrPerformed:false`. manual confirmation is required.

## State transitions and constraints

Submitted (`LISTED` internally) → admin `APPROVED` or `REJECTED`. NGO request `PENDING` → donor `APPROVED` or `DECLINED`. Acceptance locks the medicine and reserves only available quantity. A scheduled accepted request can become `COLLECTED` only with the correct protected code. Received is the same simulated completion, not a second physical-delivery claim. Code redisplay is donor-only. storage uses BCrypt plus authenticated encryption, never plaintext.

## Errors

The API returns 400 for malformed input or invalid transitions, 401 for missing authentication, 403 for insufficient permissions, 404 for missing records, 409 for conflicts and 503 for unavailable modes. Very large multipart uploads may return 413. Review mode applies a per-peer limit of 300 requests and 10 login requests per minute. The limiter returns 429 with a Retry-After header.

## Paging, retries and maintenance

`GET /api/demo/medicines`, `/requests` and `/accounts` accept `limit` (1–100, default 50) and `before` (exclusive numeric record ID, default highest signed 64-bit value). Results are ordered newest ID first, and `/requests?collection=true` includes accepted, collected, and cancelled records. Use the last record's ID for the next page. Summary returns only the latest 20 entries of each record type plus independent counts. Browse remains limited geographically.

A successful donation POST can be retried with the same photoId and identical fields; it returns the original ID without duplicated records or notifications. An uploaded label is single-use for new listings. Cancel an open request with a note; repeat cancellation does not add stock twice. Housekeeping runs once a minute in the isolated demo modes. It releases expired medicine, revoked NGO and lapsed reservations and removes unused uploads older than 24 hours. No production or physical medication transfer is supported.
