# Isolated review database

The local-auth app automatically creates the two additive authentication tables. For a manually managed isolated database, apply [auth-session-migration.sql](../MedBridge-Phase-1/medbridge/backend/src/main/resources/auth-session-migration.sql) before starting the upgraded backend. Existing bearer tokens must be replaced by signing in again. The review initializer now targets a **fresh, empty** `medbridgeportfolio` database. The earlier database and published identities must remain retired. No data, privileges or credentials were copied. Do not apply the scripts to an existing installation.

## SQL order

1. [schema.sql](../MedBridge-Phase-1/medbridge/backend/src/main/resources/schema.sql) creates the five base tables and two authentication tables (13 tables and 13 foreign keys after all three scripts).
2. [demo-schema.sql](../MedBridge-Phase-1/medbridge/backend/src/main/resources/demo-schema.sql) adds the workflow records.
3. [review-schema.sql](../MedBridge-Phase-1/medbridge/backend/src/main/resources/review-schema.sql) adds the environment marker. It records the purpose `SYNTHETIC_PORTFOLIO_ONLY`, version 1 and an expiry seven days after initialization, in UTC. Reapplying the insert cannot renew an existing marker.

The schema owner needs DDL. The runtime user receives only SELECT, INSERT, UPDATE and DELETE on the dedicated database. The server checks the database identity, marker, grants and absence of non-review users before provisioning four synthetic accounts. No public signup or local fixture import is permitted here.

## Configuration

- The [TiDB helper](../scripts/initialize-tidb-review-schema.ps1) checks a private settings file against the classpath destination pin and requires a CA bundle. It defaults to a dry run. Keep the schema owner, runtime user and all secrets separate. The helper rejects a nonzero spending limit or attached payment method.
- Select only `SPRING_PROFILES_ACTIVE=review`, `REVIEW_ENABLED=true`, `REVIEW_PURPOSE=SYNTHETIC_PORTFOLIO_ONLY`, `REVIEW_TRANSPORT=hosted-tls` and `REVIEW_TLS_TRUST=system`. Set `REVIEW_EXPIRES_AT` to an ISO UTC instant after startup, within seven days and no later than the database marker. Set `REVIEW_FRONTEND_ORIGIN` to one exact HTTPS origin without a trailing slash.
- Set `REVIEW_DB_HOST` to the approved host and `REVIEW_DB_URL` to the exact JDBC URL checked by [TiDbReviewDestination](../MedBridge-Phase-1/medbridge/backend/src/main/java/com/medbridge/review/TiDbReviewDestination.java). It uses port 4000, the isolated database and `sslMode=VERIFY_IDENTITY&serverTimezone=UTC`. Set `REVIEW_DB_INIT_SQL` to `SET SESSION foreign_key_checks=ON, tidb_txn_mode='pessimistic'`. Use the restricted prefixed `REVIEW_DB_USERNAME`.
- Supply private, distinct random values for `REVIEW_DB_PASSWORD`, `REVIEW_JWT_SECRET`, `REVIEW_DONOR_PASSWORD`, `REVIEW_NGO_PASSWORD`, `REVIEW_PENDING_PASSWORD` and `REVIEW_ADMIN_PASSWORD`. Use 32 random bytes encoded as hex for each. The four role hashes are synchronized at startup. Rotate the signing key as well to invalidate old sessions. A key change requires active collections to be rescheduled.
- Only the dedicated frontend build uses `VITE_ENABLE_REVIEW=true` and `VITE_REVIEW_API_ORIGIN` set to an HTTPS API origin. Run `npm run build -- --mode review`. Neither variable is a secret. The standard build remains read-only.

## Verification limits

This is setup documentation, not evidence of a deployment. Before enabling a new environment, check TLS identity, constrained grants, foreign keys and check constraints, concurrent reservations, restart behavior, account isolation and expiry with synthetic records. The helper and hosted target were not exercised during this audit. The legacy Aiven helper is separate and cannot initialize a TiDB service.
