# MedBridge — Smart Medicine Redistribution Network

MedBridge is a **donation-only** medicine-redistribution concept: donors offer
surplus medicine, fictional NGO/clinic receivers request it, and an
administrator screens records. No selling, resale, checkout, prices or
payments. It is a college engineering demonstration, **not** an operational
medicine-distribution service or a medical clearance system.

## What is on `main` (read this first)

The default branch, `main`, contains only the **Phase 1 foundation snapshot**,
nested under [`MedBridge-Phase-1/medbridge/`](MedBridge-Phase-1/medbridge/):

- Spring Boot 3.5.16 / Java 17 backend with a single endpoint,
  `GET /api/health`; every other API path is denied. There is **no**
  authentication, JWT login, role workflow, medicine listing/discovery,
  handover flow, or test suite on `main`, even though some dependencies for
  later phases (Spring Security, JJWT, Tess4J, mail) are already declared in
  `backend/pom.xml`.
- React 18 / Vite 5 / Tailwind starter frontend: one static Phase 1 landing
  screen (`frontend/src/App.jsx`). No dashboards or login UI.
- MySQL 8 schema (`backend/src/main/resources/schema.sql`: `users`,
  `ngo_profiles`, `medicines`, `requests`, `notifications`) plus fictional
  seed fixtures (`data.sql`). Seeding is **opt-in** (see below) and the
  fixtures are demo-only.

A separate remote branch,
[`feature/tidb-hosted-review`](https://github.com/aswinudhayasivam-create/MedBridge/tree/feature/tidb-hosted-review),
exists and earlier documentation described a fuller application living there.
That branch is **not merged into `main`**, its contents are not what a clone
of `main` gives you, and this README makes no claim about its current state.
Whether to merge, replace, or delete it is a maintainer decision.

There is **no live hosted demo**. An earlier temporary hosted review demo
ended on 22 November 2026; its links and login details have been removed.
No demo credentials are published in this repository's documentation, and
none should be added: create your own local accounts/fixtures with passwords
you choose locally and never commit them.

## Run the Phase 1 snapshot locally

Prerequisites: JDK 17, Maven 3.9+, MySQL 8.0+ running locally, Node.js 20+
and npm. Full detail is in
[`MedBridge-Phase-1/medbridge/README.md`](MedBridge-Phase-1/medbridge/README.md);
the short version, from the repository root:

```bash
# 1. Create the database and a restricted local user first (see nested
#    README). Choose your own local password; do not commit it.
# 2. Backend (terminal 1):
cd MedBridge-Phase-1/medbridge/backend
export DB_URL='jdbc:mysql://localhost:3306/medbridge?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC'
export DB_USERNAME='medbridge'
export DB_PASSWORD='<the local password you chose>'
# Opt in to schema + fictional seed fixtures for local demo only:
export SQL_INIT_MODE='always'
mvn spring-boot:run
# Health check: curl http://localhost:8080/api/health
```

```bash
# 3. Frontend (terminal 2, from the repository root):
cd MedBridge-Phase-1/medbridge/frontend
npm install
npm run dev
# Visit http://localhost:5173 (Vite proxies /api/* to localhost:8080)
```

Without `SQL_INIT_MODE=always`, SQL initialisation is off
(`spring.sql.init.mode` defaults to `never` via that variable), so a plain
deployment does not create the schema or seed demo accounts. Never enable
seeding against a real/production database: the seed fixtures are fictional
accounts whose shared password was published in this repo's history, so treat
them as compromised — delete them or replace their password hashes with ones
you generate locally before building any login on top of them.

## Configuration

Backend configuration is environment-driven
(`MedBridge-Phase-1/medbridge/backend/src/main/resources/application.properties`).
Relevant variables: `PORT` (default 8080), `DB_URL`, `DB_USERNAME`,
`DB_PASSWORD`, `SQL_INIT_MODE` (default `never`), `MAIL_HOST`, `MAIL_PORT`,
`MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_AUTH`, `MAIL_STARTTLS`, `JWT_SECRET`,
`FRONTEND_URL`. Secret variables have empty defaults; set real values only in
your shell/deployment environment, never in committed files. Note there is
no `.env` loading and no `.env.example` on `main` — export variables in the
shell that runs Maven.

## Safety constraints

This is an educational prototype, **not authorization to redistribute
drugs**. Medicine collection/distribution may require licensed partners,
permitted supply chains, correct storage, tamper-evident packaging, batch
traceability, recall checks, and a pharmacist's review, depending on
jurisdiction. Controlled medicines and items barred by applicable rules must
never become transferable by admin override. Do not enter real medicine,
patient, or address information into any demo instance, and do not reuse any
password that ever appeared in this repository's history.

## Licence

No licence file is present in this repository yet, so default copyright
applies. Adding a licence is the maintainer's decision.
