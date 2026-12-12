-- ==============================================================================
-- SQL Mastery Lab - Table Inspection & Example Queries
-- Run these in psql or the SQL Mastery Lab Playground to inspect every table.
-- ==============================================================================

-- 1. List all practice schemas and tables
SELECT table_schema, table_name
FROM information_schema.tables
WHERE table_schema IN ('trail_base', 'ecommerce', 'college', 'banking', 'employees', 'sales')
ORDER BY table_schema, table_name;

-- 2. Inspect columns & data types for a table (e.g., gear_catalog)
SELECT column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_schema = 'trail_base' AND table_name = 'gear_catalog'
ORDER BY ordinal_position;

-- 3. Beginner Core Table
SELECT * FROM trail_base.gear_catalog ORDER BY record_id;

-- 4. Multi-table E-Commerce JOIN example
SELECT o.order_id, c.full_name, p.product_name, oi.quantity, oi.unit_price
FROM ecommerce.orders o
JOIN ecommerce.customers c ON c.customer_id = o.customer_id
JOIN ecommerce.order_items oi ON oi.order_id = o.order_id
JOIN ecommerce.products p ON p.product_id = oi.product_id
ORDER BY o.order_id, oi.order_item_id;

-- 5. Employee Window Function Ranking example
SELECT
    e.full_name,
    d.department_name,
    e.salary,
    DENSE_RANK() OVER (PARTITION BY d.department_id ORDER BY e.salary DESC) AS dept_salary_rank
FROM employees.employees e
JOIN employees.departments d ON d.department_id = e.department_id
ORDER BY d.department_name, dept_salary_rank;

-- 6. Real PostgreSQL EXPLAIN ANALYZE on 5,000-row table
EXPLAIN (ANALYZE, BUFFERS)
SELECT region_code, COUNT(*), SUM(amount)
FROM sales.sales_events
WHERE event_date >= '2026-01-01'
GROUP BY region_code;
