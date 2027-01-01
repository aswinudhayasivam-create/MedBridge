# MedBridge

MedBridge is a portfolio application that simulates how donors offer unused medicine, administrators review listings and NGOs request and collect eligible packs. Use fictional details and computer-generated labels only.

![MedBridge home page in the local app](docs/screens/home.jpg)

## Live demo

**[Open MedBridge](https://med-bridge-ruddy.vercel.app/)** · [Log in](https://med-bridge-ruddy.vercel.app/login) · [Backend readiness](https://medbridge-backend-protected.onrender.com/api/public-demo/ready)

No invitation or reviewer key is needed. The live environment is an isolated public simulation; these shared, intentionally public accounts contain fictional data only.

| Role | Demo email | Demo password |
| --- | --- | --- |
| Donor | `meera@medbridge.test` | `DemoDonor2026!` |
| Admin | `admin@medbridge.test` | `DemoAdmin2026!` |
| Verified NGO | `divya@medbridge.test` | `DemoNgo2026!` |
| Pending NGO | `pending@medbridge.test` | `DemoPending2026!` |

You can also register a fictional donor using an email ending in `@demo.medbridge.invalid`; the registration form can generate an identity for you. Do not use your own email, real medicine labels, or personal or medical details.

The frontend runs on [Vercel Hobby](https://vercel.com/docs/plans/hobby), the API on [Render Free](https://render.com/docs/free), and the database on [TiDB Cloud Starter](https://docs.pingcap.com/tidbcloud/serverless-limitations/). No paid plans are required. Render sleeps after 15 minutes of inactivity, so the first request may take roughly a minute or two; retry after it wakes. Free quotas and the demo's durable write limits can pause functionality. The demo uses a dedicated database and exact-origin CORS.

## The problem

An offer alone tells an NGO little about the pack, whether it is still available or who agreed to collect it. MedBridge keeps the label, review decision, requested quantity and collection record together. No physical medicine is exchanged through the app.

## What you can do

- **Donors** register in the public demo or locally, upload a sample label, confirm the details, declare the condition and track review. Browser OCR can suggest a name, batch and expiry, distinguish manufacturing dates from expiry dates, and show any differences from the entered fields. Manual entry remains available and explicit label confirmation is required.
- **Administrators** review listings and NGO applications, revoke verification, monitor requests and inspect recent activity.
- **Verified NGOs** search approved listings by name and filter by category, distance or remaining shelf life. Each NGO can make one request per listing. Verified NGOs can download their displayed completed collection records as a CSV (no notes, contact details or handoff codes).
- **Both parties** see status changes and notifications. Acceptance reserves stock. The donor schedules collection and reveals a four-digit code. Only the requesting NGO can confirm receipt.

| Label check | Admin review | NGO search | Confirmed collection |
| --- | --- | --- | --- |
| ![Donor checks sample label](docs/screens/label.jpg) | ![Reviewer checks declared condition and expiry](docs/screens/review.jpg) | ![NGO filters listings](docs/screens/browse.jpg) | ![NGO sees the completed timeline](docs/screens/collection.jpg) |

## Stack

Java 17, Spring Boot 4.2.1, Spring Security, Nimbus JOSE, BCrypt, JPA and JDBC. React 18, React Router, Vite, Tailwind CSS, Lucide, locally bundled Fraunces and DM Sans, and optional Tesseract.js. MySQL 8.4 runs locally. The opt-in public-demo profile uses an isolated TiDB Cloud Starter database over verified TLS; local and legacy review profiles remain separate.

## Run the complete app locally

The default branch, `main`, contains the complete app. You need a JDK 17, Maven 3.9+, Node 24 with npm, Git, OpenSSL and a local Docker engine. No hosted account, external database or paid service is needed. The commands use Bash. Keep the database and API bound to loopback.

### 1. Start MySQL and the API

Run the following in one terminal. It creates a local database container and generates private credentials in the shell. Use a fresh container name for a separate database. Keep the same shell for API restarts.

```bash
git clone --branch main https://github.com/aswinudhayasivam-create/MedBridge.git
cd MedBridge
export PHASE4_DB_USERNAME=mb_local
export PHASE4_DB_PASSWORD="$(openssl rand -hex 32)"
export PHASE4_JWT_SECRET="$(openssl rand -hex 48)"
export MYSQL_DATABASE=medbridge_phase4_dev
export MYSQL_USER="$PHASE4_DB_USERNAME" MYSQL_PASSWORD="$PHASE4_DB_PASSWORD"
export MYSQL_ROOT_PASSWORD="$(openssl rand -hex 32)"
docker run --detach --name medbridge-local \
  --publish 127.0.0.1:13306:3306 \
  --env MYSQL_DATABASE --env MYSQL_USER --env MYSQL_PASSWORD --env MYSQL_ROOT_PASSWORD \
  mysql:8.4
until docker exec medbridge-local sh -c 'MYSQL_PWD="$MYSQL_PASSWORD" mysql -h127.0.0.1 -u"$MYSQL_USER" -D"$MYSQL_DATABASE" -e "SELECT 1"' >/dev/null 2>&1
do sleep 2; done
cd MedBridge-Phase-1/medbridge/backend
SPRING_PROFILES_ACTIVE=local-auth APP_ALLOW_REGISTRATION=true APP_DEMO_WORKFLOWS=true mvn spring-boot:run
```

The profile pins MySQL to `127.0.0.1:13306/medbridge_phase4_dev` and the API to `127.0.0.1:8080`. It runs [schema.sql](MedBridge-Phase-1/medbridge/backend/src/main/resources/schema.sql) and [demo-schema.sql](MedBridge-Phase-1/medbridge/backend/src/main/resources/demo-schema.sql) and provisions local fixtures. Skip the older manual `data.sql` seed, which uses different records. The example environment files describe other modes and are unnecessary here.

### 2. Start the website

In a second terminal from the repository root, run

```bash
cd MedBridge-Phase-1/medbridge/frontend
npm ci
VITE_ENABLE_AUTH_SUBMISSIONS=true VITE_ENABLE_DEMO_WORKFLOWS=true VITE_API_BASE_URL= npm run dev:local-auth
```

Open [the local app](http://127.0.0.1:5173). Vite proxies relative API requests. Ordinary `npm run dev` and `npm run build` provide a read-only preview. Both registration and workflow flags are off by default. Never put credentials in a Vite variable.

Stop the two processes with Ctrl+C, then run `docker stop medbridge-local`. Restart with `docker start medbridge-local` and the same credentials. Store them privately if you need the database after closing the shell. The existing Windows PowerShell launchers use an F: drive and Docker Desktop. Run `./scripts/phase4-local-auth.ps1 Prepare` once, then `./scripts/phase5-demo.ps1 Database`, `Backend` and `Frontend` separately from the root after installing frontend dependencies.

### 3. Try the three roles

Open separate browser tabs for each role. Sessions live in memory, so reloading signs you out. **Log in** offers four local-only account buttons that fill the form. They are shared test fixtures. Never expose the local server to the internet.

| Account | Local identity | What to try |
| --- | --- | --- |
| Donor | meera@medbridge.test | Offer a pack or create a new donor instead |
| Admin | admin@medbridge.test | Approve the listing with a review note |
| Verified NGO | divya@medbridge.test | Search for the approved pack and request a quantity |
| Pending NGO | pending@medbridge.test | Check that browsing is restricted before approval |

1. Create a donor with a fictional email and a unique test password. The app assigns a shared test location without collecting GPS data. Open **New donation** and use **Use synthetic sample details**, then download the generated sample label, or upload your own synthetic PNG/JPEG up to 1 MB. Use a date at least three months away. Confirm the label and submit.
2. In the admin tab open **Medicine review**, check the pack, write a note and approve. In the verified NGO tab open **Browse donations**, choose the pack and send a request.
3. Back in the donor tab open **NGO requests**, accept with a note and schedule collection now or within seven days, in India Standard Time. Reveal the code privately. In the NGO tab open **Collections** and enter it. Reopen a page from the menu to fetch recent changes.

## Verify

From the backend directory, `mvn verify` runs Java tests including a Docker-backed schema test. `mvn -Dtest=ReviewMySqlIT test` uses a separate temporary MySQL container on port 13307. In the shell with the local credentials and an isolated running database, stop the API before running

```bash
APP_ALLOW_REGISTRATION=true mvn -Dtest=LocalAuthMySqlIT test
APP_DEMO_WORKFLOWS=true mvn -Dtest=DemoMySqlIT test
```

From the frontend directory, run `npm test`, `npm run test:safety`, `npm audit` and `npm run build`. With both local servers running, use `npx playwright install chromium` followed by `npm run test:journey`. Use `npm run test:ocr-browser` for the cold-browser OCR and manual fallback check. This creates a test donor, listing and collection in the local database and checks key mobile screens with axe. Use a disposable database.

## Limits

- A simulation only. The app cannot validate clinical suitability, actual NGO licences, physical storage, chain of custody or legal permission. Never upload personal or medical data.
- The browser sends the sample image to the API for storage. Optional OCR serves its engine and English model from the application origin. It does not need a third-party network connection when the local application server is running. Recognition can fail or be inaccurate. A human must check the label.
- A local, individually registered donor or NGO can generate a one-use recovery code after re-entering their password. Store it privately; it expires after 30 days. Recovery is not available for shared demo credentials, administrators or hosted review identities. Explicit sign-out revokes that session on the server when the request succeeds; recovery invalidates all existing sessions. Closing or refreshing a browser still merely clears in-memory state.
- Cancel a pending or accepted request from its card. Unscheduled accepted reservations lapse after seven days; scheduled ones release stock 24 hours after code expiry. Expired medicines and revoked NGO reservations are released by periodic housekeeping while the backend runs. Collected inventory stays consumed. A retry using the same uploaded label and unchanged donation returns the original record; a different listing requires a new upload. Unused label uploads become eligible for cleanup after 24 hours.
- Dashboard totals are computed separately from recent records. Donation, request and account lists load 50 records at a time. The browse list remains a geographic demo search; real-time updates and full large-scale profiling are not implemented.
- Existing local-auth databases automatically create the new authentication tables when starting the upgraded backend. For other manually initialized isolated databases, apply [auth-session-migration.sql](MedBridge-Phase-1/medbridge/backend/src/main/resources/auth-session-migration.sql) as the schema owner before starting. Previous bearer tokens cannot survive the upgrade; sign in again. Existing demo tables can also add the two lookup indexes with [demo-photo-index-migration.sql](MedBridge-Phase-1/medbridge/backend/src/main/resources/demo-photo-index-migration.sql); fresh tables include them.
- The previous private hosted review is closed. The current public demo is intentionally synthetic and separate from it; the complete donation-to-collection journey was exercised against the live Vercel, Render and TiDB services at 390 px. That does not establish real-world clinical suitability, concurrent-load performance or availability guarantees. Public demo limits are 25 registrations and 30 photo uploads daily, with lifetime caps of 250 registrations and 200 uploads; other protected writes have a 250/day and 10,000 lifetime attempt budget. When a cap is reached, the operator must review and restore capacity. Do not deploy this profile for real users or medicines.

[API reference](API-DOCUMENTATION.md) · [Audit and roadmap](docs/AUDIT.md) · [Changes](CHANGELOG.md) · [Legacy isolated TiDB review setup](docs/TIDB-REVIEW-MIGRATION.md) · [Contact via GitHub](https://github.com/aswinudhayasivam-create/MedBridge/issues)
