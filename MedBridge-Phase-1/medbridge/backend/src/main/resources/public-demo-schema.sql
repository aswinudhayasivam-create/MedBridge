-- Run only as the owner of the new empty medbridgepublicdemo database.
-- Install schema.sql and demo-schema.sql first. Never initialize the old review DB.
CREATE TABLE IF NOT EXISTS public_demo_environment (
    environment_id VARCHAR(60) PRIMARY KEY,
    purpose VARCHAR(80) NOT NULL,
    schema_version INTEGER NOT NULL
) ENGINE=InnoDB;
INSERT INTO public_demo_environment(environment_id,purpose,schema_version)
VALUES ('medbridge-public-demo-v1','SYNTHETIC_PUBLIC_DEMO_ONLY',1);
CREATE TABLE IF NOT EXISTS public_demo_quota (
    bucket VARCHAR(64) PRIMARY KEY,
    used INTEGER NOT NULL DEFAULT 0
) ENGINE=InnoDB;
