-- ==============================================================================
-- SQL Mastery Lab - Reset Practice Database Script
-- Drops and recreates template practice schemas cleanly.
-- ==============================================================================

DROP SCHEMA IF EXISTS trail_base CASCADE;
DROP SCHEMA IF EXISTS ecommerce CASCADE;
DROP SCHEMA IF EXISTS college CASCADE;
DROP SCHEMA IF EXISTS banking CASCADE;
DROP SCHEMA IF EXISTS employees CASCADE;
DROP SCHEMA IF EXISTS sales CASCADE;

-- After running reset.sql, re-run database/schema.sql followed by database/seed.sql.
