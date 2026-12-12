-- ==============================================================================
-- SQL Mastery Lab - PostgreSQL Initializer (Docker Entrypoint)
-- Creates separated Application Database and Isolated Practice Database + roles.
-- ==============================================================================

-- 1. Create dedicated roles if they do not exist
DO $$
BEGIN
    IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'sql_app_user') THEN
        CREATE ROLE sql_app_user WITH LOGIN PASSWORD 'sql_app_dev_password';
    END IF;

    IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'sql_practice_admin') THEN
        CREATE ROLE sql_practice_admin WITH LOGIN PASSWORD 'sql_practice_admin_dev_password' CREATEDB;
    END IF;

    IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'sql_learner_role') THEN
        CREATE ROLE sql_learner_role WITH LOGIN PASSWORD 'sql_learner_dev_password'
            NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION;
    END IF;

    -- Allow practice admin to create isolated workspace schemas/tables owned by learner role
    GRANT sql_learner_role TO sql_practice_admin;
END
$$;

-- 2. Create Application Database (isolated from practice learner role)
SELECT 'CREATE DATABASE sql_mastery_app OWNER sql_app_user'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'sql_mastery_app')\gexec

-- 3. Create Practice Database
SELECT 'CREATE DATABASE sql_mastery_practice OWNER sql_practice_admin'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'sql_mastery_practice')\gexec

-- 4. Lock down cross-database access
REVOKE ALL ON DATABASE sql_mastery_app FROM PUBLIC;
REVOKE ALL ON DATABASE sql_mastery_app FROM sql_learner_role;
GRANT ALL PRIVILEGES ON DATABASE sql_mastery_app TO sql_app_user;

REVOKE ALL ON DATABASE sql_mastery_practice FROM PUBLIC;
GRANT ALL PRIVILEGES ON DATABASE sql_mastery_practice TO sql_practice_admin;
GRANT CONNECT, TEMP ON DATABASE sql_mastery_practice TO sql_learner_role;
