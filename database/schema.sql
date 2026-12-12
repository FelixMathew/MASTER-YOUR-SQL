-- ==============================================================================
-- SQL Mastery Lab - Master Practice Database Schema
-- Datasets:
--   1. trail_base  (Beginner core gear_catalog, gear_suppliers, gear_orders)
--   2. ecommerce   (categories, customers, products, orders, order_items, payments, inventory)
--   3. college     (departments, instructors, courses, students, enrollments)
--   4. banking     (branches, customers, accounts, transactions)
--   5. employees   (departments, employees, salaries, projects, employee_projects)
--   6. sales       (regions, customers, products, orders, order_items, sales_events)
-- ==============================================================================

CREATE SCHEMA IF NOT EXISTS trail_base;
CREATE SCHEMA IF NOT EXISTS ecommerce;
CREATE SCHEMA IF NOT EXISTS college;
CREATE SCHEMA IF NOT EXISTS banking;
CREATE SCHEMA IF NOT EXISTS employees;
CREATE SCHEMA IF NOT EXISTS sales;

-- ==============================================================================
-- 1. TRAIL_BASE SCHEMA (Core Beginner Dataset)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS trail_base.gear_suppliers (
    supplier_id INTEGER PRIMARY KEY,
    supplier_name VARCHAR(100) NOT NULL,
    city VARCHAR(80) NOT NULL,
    support_email VARCHAR(120) UNIQUE NOT NULL
);

CREATE TABLE IF NOT EXISTS trail_base.gear_catalog (
    record_id INTEGER PRIMARY KEY,
    display_name VARCHAR(100) NOT NULL,
    gear_group VARCHAR(60) NOT NULL,
    unit_price NUMERIC(10, 2) NOT NULL CHECK (unit_price >= 0),
    rating_score NUMERIC(3, 1) CHECK (rating_score BETWEEN 0 AND 5),
    season VARCHAR(40) NOT NULL DEFAULT 'All year',
    stock_qty INTEGER NOT NULL DEFAULT 25 CHECK (stock_qty >= 0),
    supplier_id INTEGER REFERENCES trail_base.gear_suppliers(supplier_id)
);

CREATE TABLE IF NOT EXISTS trail_base.gear_orders (
    order_id INTEGER PRIMARY KEY,
    record_id INTEGER REFERENCES trail_base.gear_catalog(record_id),
    buyer_name VARCHAR(100) NOT NULL,
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    order_date DATE NOT NULL,
    order_status VARCHAR(30) NOT NULL DEFAULT 'completed'
);

-- ==============================================================================
-- 2. ECOMMERCE SCHEMA (Project 2 + Intermediate/Join Lessons)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS ecommerce.categories (
    category_id INTEGER PRIMARY KEY,
    category_name VARCHAR(80) UNIQUE NOT NULL,
    description TEXT
);

CREATE TABLE IF NOT EXISTS ecommerce.customers (
    customer_id INTEGER PRIMARY KEY,
    full_name VARCHAR(120) NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    city VARCHAR(80) NOT NULL,
    state VARCHAR(60) NOT NULL,
    signup_date DATE NOT NULL,
    tier VARCHAR(30) NOT NULL DEFAULT 'Standard'
);

CREATE TABLE IF NOT EXISTS ecommerce.products (
    product_id INTEGER PRIMARY KEY,
    product_name VARCHAR(120) NOT NULL,
    category_id INTEGER NOT NULL REFERENCES ecommerce.categories(category_id),
    price NUMERIC(10, 2) NOT NULL CHECK (price >= 0),
    cost_price NUMERIC(10, 2) NOT NULL CHECK (cost_price >= 0),
    rating NUMERIC(3, 1),
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS ecommerce.inventory (
    inventory_id INTEGER PRIMARY KEY,
    product_id INTEGER UNIQUE NOT NULL REFERENCES ecommerce.products(product_id),
    stock_quantity INTEGER NOT NULL CHECK (stock_quantity >= 0),
    reorder_level INTEGER NOT NULL DEFAULT 10,
    warehouse_code VARCHAR(20) NOT NULL
);

CREATE TABLE IF NOT EXISTS ecommerce.orders (
    order_id INTEGER PRIMARY KEY,
    customer_id INTEGER NOT NULL REFERENCES ecommerce.customers(customer_id),
    order_date TIMESTAMP NOT NULL,
    status VARCHAR(30) NOT NULL CHECK (status IN ('pending', 'paid', 'shipped', 'delivered', 'cancelled')),
    shipping_fee NUMERIC(8, 2) NOT NULL DEFAULT 0.00,
    coupon_code VARCHAR(30)
);

CREATE TABLE IF NOT EXISTS ecommerce.order_items (
    order_item_id INTEGER PRIMARY KEY,
    order_id INTEGER NOT NULL REFERENCES ecommerce.orders(order_id) ON DELETE CASCADE,
    product_id INTEGER NOT NULL REFERENCES ecommerce.products(product_id),
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    unit_price NUMERIC(10, 2) NOT NULL CHECK (unit_price >= 0)
);

CREATE TABLE IF NOT EXISTS ecommerce.payments (
    payment_id INTEGER PRIMARY KEY,
    order_id INTEGER NOT NULL REFERENCES ecommerce.orders(order_id),
    payment_method VARCHAR(40) NOT NULL,
    amount NUMERIC(10, 2) NOT NULL CHECK (amount >= 0),
    payment_status VARCHAR(30) NOT NULL,
    paid_at TIMESTAMP
);

-- ==============================================================================
-- 3. COLLEGE SCHEMA (Project 1: Student Management System)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS college.departments (
    department_id INTEGER PRIMARY KEY,
    department_name VARCHAR(100) UNIQUE NOT NULL,
    building VARCHAR(80) NOT NULL
);

CREATE TABLE IF NOT EXISTS college.instructors (
    instructor_id INTEGER PRIMARY KEY,
    full_name VARCHAR(120) NOT NULL,
    email VARCHAR(140) UNIQUE NOT NULL,
    department_id INTEGER NOT NULL REFERENCES college.departments(department_id),
    hire_year INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS college.courses (
    course_id INTEGER PRIMARY KEY,
    course_code VARCHAR(20) UNIQUE NOT NULL,
    title VARCHAR(140) NOT NULL,
    credits INTEGER NOT NULL CHECK (credits BETWEEN 1 AND 6),
    department_id INTEGER NOT NULL REFERENCES college.departments(department_id),
    instructor_id INTEGER REFERENCES college.instructors(instructor_id)
);

CREATE TABLE IF NOT EXISTS college.students (
    student_id INTEGER PRIMARY KEY,
    full_name VARCHAR(120) NOT NULL,
    email VARCHAR(140) UNIQUE NOT NULL,
    department_id INTEGER NOT NULL REFERENCES college.departments(department_id),
    enrollment_year INTEGER NOT NULL,
    gpa NUMERIC(3, 2) CHECK (gpa BETWEEN 0.00 AND 10.00)
);

CREATE TABLE IF NOT EXISTS college.enrollments (
    enrollment_id INTEGER PRIMARY KEY,
    student_id INTEGER NOT NULL REFERENCES college.students(student_id),
    course_id INTEGER NOT NULL REFERENCES college.courses(course_id),
    semester VARCHAR(30) NOT NULL,
    grade VARCHAR(4),
    score INTEGER CHECK (score BETWEEN 0 AND 100),
    UNIQUE (student_id, course_id, semester)
);

-- ==============================================================================
-- 4. BANKING SCHEMA (Project 3: Banking Database & Transactions)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS banking.branches (
    branch_id INTEGER PRIMARY KEY,
    branch_name VARCHAR(100) NOT NULL,
    city VARCHAR(80) NOT NULL,
    ifsc_code VARCHAR(20) UNIQUE NOT NULL
);

CREATE TABLE IF NOT EXISTS banking.customers (
    customer_id INTEGER PRIMARY KEY,
    full_name VARCHAR(120) NOT NULL,
    phone VARCHAR(25) NOT NULL,
    city VARCHAR(80) NOT NULL,
    kyc_verified BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS banking.accounts (
    account_id INTEGER PRIMARY KEY,
    account_number VARCHAR(24) UNIQUE NOT NULL,
    customer_id INTEGER NOT NULL REFERENCES banking.customers(customer_id),
    branch_id INTEGER NOT NULL REFERENCES banking.branches(branch_id),
    account_type VARCHAR(30) NOT NULL CHECK (account_type IN ('savings', 'checking', 'fixed_deposit')),
    balance NUMERIC(14, 2) NOT NULL CHECK (balance >= 0),
    opened_date DATE NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'active'
);

CREATE TABLE IF NOT EXISTS banking.transactions (
    transaction_id INTEGER PRIMARY KEY,
    account_id INTEGER NOT NULL REFERENCES banking.accounts(account_id),
    txn_type VARCHAR(20) NOT NULL CHECK (txn_type IN ('deposit', 'withdrawal', 'transfer_in', 'transfer_out')),
    amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
    txn_timestamp TIMESTAMP NOT NULL,
    reference_note VARCHAR(160)
);

-- ==============================================================================
-- 5. EMPLOYEES SCHEMA (Project 4: Employee Analytics & Window Functions)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS employees.departments (
    department_id INTEGER PRIMARY KEY,
    department_name VARCHAR(80) UNIQUE NOT NULL,
    location VARCHAR(80) NOT NULL,
    annual_budget NUMERIC(14, 2) NOT NULL
);

CREATE TABLE IF NOT EXISTS employees.employees (
    employee_id INTEGER PRIMARY KEY,
    full_name VARCHAR(120) NOT NULL,
    job_title VARCHAR(100) NOT NULL,
    department_id INTEGER NOT NULL REFERENCES employees.departments(department_id),
    manager_id INTEGER REFERENCES employees.employees(employee_id),
    hire_date DATE NOT NULL,
    salary NUMERIC(12, 2) NOT NULL CHECK (salary > 0),
    performance_score NUMERIC(3, 1)
);

CREATE TABLE IF NOT EXISTS employees.salaries (
    salary_id INTEGER PRIMARY KEY,
    employee_id INTEGER NOT NULL REFERENCES employees.employees(employee_id),
    effective_date DATE NOT NULL,
    amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0)
);

CREATE TABLE IF NOT EXISTS employees.projects (
    project_id INTEGER PRIMARY KEY,
    project_name VARCHAR(120) NOT NULL,
    department_id INTEGER NOT NULL REFERENCES employees.departments(department_id),
    start_date DATE NOT NULL,
    budget NUMERIC(12, 2) NOT NULL
);

CREATE TABLE IF NOT EXISTS employees.employee_projects (
    employee_id INTEGER NOT NULL REFERENCES employees.employees(employee_id),
    project_id INTEGER NOT NULL REFERENCES employees.projects(project_id),
    role VARCHAR(80) NOT NULL,
    hours_allocated INTEGER NOT NULL CHECK (hours_allocated > 0),
    PRIMARY KEY (employee_id, project_id)
);

-- ==============================================================================
-- 6. SALES SCHEMA (Project 5 + Performance & EXPLAIN ANALYZE Dataset)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS sales.regions (
    region_id INTEGER PRIMARY KEY,
    region_name VARCHAR(80) UNIQUE NOT NULL,
    country VARCHAR(80) NOT NULL
);

CREATE TABLE IF NOT EXISTS sales.customers (
    customer_id INTEGER PRIMARY KEY,
    customer_name VARCHAR(120) NOT NULL,
    segment VARCHAR(40) NOT NULL,
    region_id INTEGER NOT NULL REFERENCES sales.regions(region_id),
    created_at DATE NOT NULL
);

CREATE TABLE IF NOT EXISTS sales.products (
    product_id INTEGER PRIMARY KEY,
    sku VARCHAR(30) UNIQUE NOT NULL,
    product_name VARCHAR(120) NOT NULL,
    category VARCHAR(60) NOT NULL,
    unit_price NUMERIC(10, 2) NOT NULL
);

CREATE TABLE IF NOT EXISTS sales.orders (
    order_id INTEGER PRIMARY KEY,
    customer_id INTEGER NOT NULL REFERENCES sales.customers(customer_id),
    region_id INTEGER NOT NULL REFERENCES sales.regions(region_id),
    order_date DATE NOT NULL,
    status VARCHAR(30) NOT NULL
);

CREATE TABLE IF NOT EXISTS sales.order_items (
    item_id INTEGER PRIMARY KEY,
    order_id INTEGER NOT NULL REFERENCES sales.orders(order_id),
    product_id INTEGER NOT NULL REFERENCES sales.products(product_id),
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    unit_price NUMERIC(10, 2) NOT NULL
);

-- Larger table (5,000+ rows) for genuine PostgreSQL EXPLAIN ANALYZE & indexing lessons
CREATE TABLE IF NOT EXISTS sales.sales_events (
    event_id INTEGER PRIMARY KEY,
    customer_id INTEGER NOT NULL,
    region_code VARCHAR(16) NOT NULL,
    category VARCHAR(40) NOT NULL,
    event_date DATE NOT NULL,
    amount NUMERIC(10, 2) NOT NULL,
    channel VARCHAR(20) NOT NULL
);
