# MedBridge — Smart Medicine Redistribution Network

MedBridge is a **donation-only** sample application connecting donors with verified NGO/clinic receivers. **No selling, resale, checkout, prices or payments.** The later informational estimated donation value is not a transaction price.

## Project status

**Phase 1 complete:** Spring Boot and React/Vite starters, MySQL schema, idempotent demo seed data, setup and health endpoint. No production workflow or authentication is implemented yet. Phase 2 adds role models and JWT authentication; Phases 3–8 implement the remaining features.

## Prerequisites

- JDK 17 (`java -version`)
- Maven 3.9+ (`mvn -version`)
- MySQL 8.0+ running locally
- Node.js 20+ and npm (`node -v`, `npm -v`)
- Tesseract language pack will be required starting Phase 3

## 1. Create the database and restricted local user

In the MySQL CLI as an administrator:

```sql
CREATE DATABASE IF NOT EXISTS medbridge CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS 'medbridge'@'localhost' IDENTIFIED BY '<choose-a-local-password>';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, REFERENCES ON medbridge.* TO 'medbridge'@'localhost';
```

Schema creation and seeding are **opt-in**: they run only when you start the
backend with `SQL_INIT_MODE=always` (see below). Both scripts use
`IF NOT EXISTS` / `INSERT IGNORE`, so restarting will not duplicate sample
rows, and existing modified rows are left untouched. **Never enable seeding
against a production or shared database** — the seed fixtures are fictional
demo accounts whose shared password was published in this repository's
history, so treat them as compromised. Replace this mechanism with database
migrations in a later phase.

## 2. Run the backend

From the repository root, `cd MedBridge-Phase-1/medbridge/backend`, then
create environment variables in your shell (Spring Boot does not read `.env`
automatically, and there is no `.env.example` in this snapshot). Use the same
local password you chose in step 1, and opt in to local schema/seed creation
with `SQL_INIT_MODE`:

```bash
# Linux/macOS
export DB_URL='jdbc:mysql://localhost:3306/medbridge?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC'
export DB_USERNAME='medbridge'
export DB_PASSWORD='<choose-a-local-password>'
export SQL_INIT_MODE='always'  # local demo only; omit elsewhere
mvn spring-boot:run
```

Windows PowerShell equivalent:

```powershell
$env:DB_URL='jdbc:mysql://localhost:3306/medbridge?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC'
$env:DB_USERNAME='medbridge'
$env:DB_PASSWORD='<choose-a-local-password>'
$env:SQL_INIT_MODE='always'  # local demo only; omit elsewhere
mvn spring-boot:run
```

Health check: visit <http://localhost:8080/api/health> or run:

```bash
curl http://localhost:8080/api/health
```

Expected response: `{"application":"MedBridge","phase":"1","status":"UP"}` (JSON key order is not guaranteed). All other API paths are intentionally denied until authentication is built.

## 3. Run the frontend

In a **second terminal**, from the repository root,
`cd MedBridge-Phase-1/medbridge/frontend`, then:

```bash
npm install
npm run dev
```

Visit <http://localhost:5173>. The Phase 1 starter screen renders. The Vite development proxy forwards `/api/*` to `http://localhost:8080`.

## 4. Inspect seeded data

Run in MySQL:

```sql
USE medbridge;
SELECT role, COUNT(*) AS total FROM users GROUP BY role;
SELECT status, COUNT(*) AS total FROM medicines GROUP BY status;
SELECT u.email, p.org_name, u.verified FROM users u JOIN ngo_profiles p ON p.ngo_id = u.user_id;
```

Demo fixtures: **1 admin, 3 donors, 4 fictional NGOs, 10 medicines, 2 requests, 3 notifications**. Three fictional NGO accounts have `verified=1`; the fourth is unverified for verification-flow testing. Coordinates are illustrative around Coimbatore and do **not** correspond to verified actual medical providers.

The seeded users are fictional fixtures only, and no login exists in
Phase 1, so their passwords are irrelevant to running this snapshot. No demo
password is published here: if you build authentication on top of this
snapshot, delete the seed users or replace their password hashes with hashes
of passwords you generate locally, and never reuse any password that ever
appeared in this repository's history.

## Database diagram

```text
users (user_id PK) ─── 1:1 ─── ngo_profiles (ngo_id PK/FK)
       │
       ├── 1:N ─── medicines (donor_id FK)
       │                │
       │                └── 1:N ─── requests (medicine_id FK)
       │                                │
       ├────────────────────────────────┘ receiver_id FK
       │
       └── 1:N ─── notifications (user_id FK)
```

## Roles and planned workflow

- **DONOR:** list medicines, confirm OCR fields, approve/decline NGO requests, donation history.
- **NGO:** browse eligible nearby listings, request medicine, confirm collection.
- **ADMIN:** verify NGOs, review flags, moderate users and view aggregate impact statistics.

Medicine statuses: `LISTED → FLAGGED → APPROVED/REJECTED`, or `LISTED → APPROVED → MATCHED → REQUESTED → COMPLETED`. Declining a request returns the medicine to `MATCHED` if still eligible. Request rows have their own `PENDING`, `APPROVED`, `DECLINED`, `COLLECTED`, `CANCELLED` statuses. Status transitions must be implemented transactionally in Phase 4.

## Important safety constraints

This is an educational prototype, **not authorization to redistribute drugs**. Laws vary by jurisdiction. In India and elsewhere, medicine collection/distribution may require licensed partners, permitted supply chains, correct storage, tamper-evident packaging, batch traceability, recall checks, and a pharmacist's review. The intended safety filter is only an initial screening step, **not a medical or legal clearance**. Controlled medicines and items barred by applicable rules must never become transferable by admin override. Near-expiry medicines must be reviewed and also satisfy any minimum remaining shelf life at handover. Implement all compliance controls before any real deployment. OCR is assistive, and manual confirmation plus provenance checks are required. Do not disclose donor home coordinates to other users.

## Phase map

1. **Foundation:** this phase.
2. JWT authentication, roles, User and NGO entities.
3. Medicine upload, Tess4J OCR, safety checks, estimated value reference.
4. Distance matching, transactional requests, email/in-app notifications, admin API.
5. JUnit 5 and Mockito tests.
6. Shared React UI library, public pages and authentication UX.
7. Donor, NGO and admin dashboards connected to API.
8. Loading, accessibility, animations and deployment guidance.

## File layout

```text
medbridge/
├── backend/
│   ├── pom.xml
│   └── src/
│       ├── main/
│       │   ├── java/com/medbridge/
│       │   │   ├── MedBridgeApplication.java
│       │   │   ├── config/StartupSecurityConfig.java
│       │   │   ├── controller/HealthController.java
│       │   │   └── config/ + controller/ only (model/dto/repository/service/security/exception arrive in Phase 2+)
│       │   └── resources/{application.properties,schema.sql,data.sql}
│       └── test/java/com/medbridge/ (Phase 5)
├── frontend/
│   ├── package.json
│   ├── vite.config.js
│   ├── postcss.config.js
│   ├── tailwind.config.js
│   ├── index.html
│   └── src/
│       ├── main.jsx
│       ├── App.jsx
│       ├── index.css
│       └── App.jsx, main.jsx, index.css only (components/pages/etc. arrive in Phase 6+)
└── README.md   (.gitignore lives at the repository root)
```
