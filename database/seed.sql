-- ==============================================================================
-- SQL Mastery Lab - Idempotent Practice Seed Data
-- Safe to run repeatedly without duplicate rows.
-- ==============================================================================

-- 1. TRAIL_BASE (Core Beginner Dataset)
INSERT INTO trail_base.gear_suppliers (supplier_id, supplier_name, city, support_email) VALUES
(1, 'Summit Forge Ltd', 'Bengaluru', 'support@summitforge.example'),
(2, 'Monsoon Outdoors', 'Chennai', 'hello@monsoonoutdoors.example'),
(3, 'Evergreen Camp Co', 'Pune', 'care@evergreencamp.example'),
(4, 'WildTrack Supply', 'Kochi', 'team@wildtrack.example')
ON CONFLICT (supplier_id) DO NOTHING;

INSERT INTO trail_base.gear_catalog (record_id, display_name, gear_group, unit_price, rating_score, season, stock_qty, supplier_id) VALUES
(1, 'Lantern', 'Night Gear', 40.00, 4.6, 'All year', 32, 1),
(2, 'Dry Bag', 'Camp Gear', 120.00, 4.8, 'All year', 18, 2),
(3, 'Camp Stool', 'Camp Gear', 75.00, 4.1, 'All year', 24, 3),
(4, 'Mixing Jug', 'Cookware', 12.00, 4.9, 'All year', 50, 3),
(5, 'Recharge Plug', 'Accessories', 60.00, 3.9, 'All year', 40, 1),
(6, 'Sleeping Mat', 'Camp Gear', 90.00, 4.3, 'All year', 14, 2)
ON CONFLICT (record_id) DO NOTHING;

INSERT INTO trail_base.gear_orders (order_id, record_id, buyer_name, quantity, order_date, order_status) VALUES
(101, 1, 'Arjun Nair', 2, '2026-01-10', 'completed'),
(102, 2, 'Priya Raman', 1, '2026-01-12', 'completed'),
(103, 4, 'Karthik Raj', 3, '2026-01-15', 'completed'),
(104, 6, 'Meera Menon', 1, '2026-01-18', 'shipped'),
(105, 1, 'Divya Suresh', 1, '2026-01-20', 'pending'),
(106, 3, 'Vikram Joshi', 2, '2026-01-22', 'completed'),
(107, 2, 'Ananya Iyer', 2, '2026-01-25', 'completed')
ON CONFLICT (order_id) DO NOTHING;

-- 2. ECOMMERCE SCHEMA
INSERT INTO ecommerce.categories (category_id, category_name, description) VALUES
(1, 'Electronics', 'Headphones, power banks, keyboards, and smart gadgets'),
(2, 'Home & Kitchen', 'Cookware, bottles, coffee gear, and organizers'),
(3, 'Fitness', 'Yoga mats, resistance bands, and training gear'),
(4, 'Books', 'Technical programming, SQL, and design books'),
(5, 'Apparel', 'Everyday wear, jackets, and trail footwear'),
(6, 'Office', 'Desk accessories, lamps, and ergonomic stands')
ON CONFLICT (category_id) DO NOTHING;

INSERT INTO ecommerce.customers (customer_id, full_name, email, city, state, signup_date, tier) VALUES
(1, 'Aarav Sharma', 'aarav@shop.example', 'Chennai', 'Tamil Nadu', '2025-02-14', 'Gold'),
(2, 'Nandini Devi', 'nandini@shop.example', 'Coimbatore', 'Tamil Nadu', '2025-03-01', 'Silver'),
(3, 'Rohan Verma', 'rohan@shop.example', 'Bengaluru', 'Karnataka', '2025-03-19', 'Gold'),
(4, 'Sneha Krishnan', 'sneha@shop.example', 'Kochi', 'Kerala', '2025-04-08', 'Standard'),
(5, 'Farhan Ali', 'farhan@shop.example', 'Hyderabad', 'Telangana', '2025-05-22', 'Platinum'),
(6, 'Kavya Patel', 'kavya@shop.example', 'Pune', 'Maharashtra', '2025-06-11', 'Standard'),
(7, 'Siddharth Rao', 'siddharth@shop.example', 'Chennai', 'Tamil Nadu', '2025-07-04', 'Silver'),
(8, 'Lakshmi Narayanan', 'lakshmi@shop.example', 'Madurai', 'Tamil Nadu', '2025-08-19', 'Standard'),
(9, 'Ishaan Gupta', 'ishaan@shop.example', 'Delhi', 'Delhi', '2025-09-12', 'Gold'),
(10, 'Deepika Balaji', 'deepika@shop.example', 'Trichy', 'Tamil Nadu', '2025-10-05', 'Standard'),
(11, 'Varun Kulkarni', 'varun@shop.example', 'Mumbai', 'Maharashtra', '2025-11-18', 'Silver'),
(12, 'Harini Subramanian', 'harini@shop.example', 'Chennai', 'Tamil Nadu', '2026-01-03', 'Standard')
ON CONFLICT (customer_id) DO NOTHING;

INSERT INTO ecommerce.products (product_id, product_name, category_id, price, cost_price, rating, is_active) VALUES
(1, 'Mechanical Keyboard', 1, 89.00, 52.00, 4.7, TRUE),
(2, 'USB-C Power Bank 20000mAh', 1, 45.00, 24.00, 4.5, TRUE),
(3, 'Noise-Canceling Earbuds', 1, 129.00, 74.00, 4.6, TRUE),
(4, 'Insulated Steel Bottle', 2, 28.00, 11.00, 4.8, TRUE),
(5, 'Pour-Over Coffee Kettle', 2, 54.00, 29.00, 4.4, TRUE),
(6, 'Cast Iron Skillet', 2, 68.00, 35.00, 4.9, TRUE),
(7, 'Cork Yoga Mat', 3, 49.00, 22.00, 4.3, TRUE),
(8, 'Resistance Band Set', 3, 24.00, 9.50, 4.2, TRUE),
(9, 'SQL Internals Handbook', 4, 38.00, 14.00, 4.9, TRUE),
(10, 'Designing Data Systems', 4, 52.00, 21.00, 4.8, TRUE),
(11, 'All-Weather Windbreaker', 5, 95.00, 48.00, 4.4, TRUE),
(12, 'Laptop Riser Stand', 6, 36.00, 16.00, 4.5, TRUE),
(13, 'LED Desk Task Lamp', 6, 42.00, 19.00, NULL, TRUE),
(14, 'Legacy Mouse Pad', 6, 12.00, 3.00, 3.8, FALSE)
ON CONFLICT (product_id) DO NOTHING;

INSERT INTO ecommerce.inventory (inventory_id, product_id, stock_quantity, reorder_level, warehouse_code) VALUES
(1, 1, 34, 10, 'BLR-01'),
(2, 2, 58, 15, 'MAA-02'),
(3, 3, 19, 10, 'BLR-01'),
(4, 4, 85, 20, 'MAA-02'),
(5, 5, 12, 10, 'HYD-01'),
(6, 6, 7, 10, 'HYD-01'),
(7, 7, 42, 12, 'MAA-02'),
(8, 8, 63, 15, 'BLR-01'),
(9, 9, 27, 8, 'MAA-02'),
(10, 10, 21, 8, 'BLR-01'),
(11, 11, 15, 10, 'BOM-01'),
(12, 12, 31, 10, 'BLR-01'),
(13, 13, 0, 10, 'MAA-02'),
(14, 14, 4, 5, 'BOM-01')
ON CONFLICT (inventory_id) DO NOTHING;

INSERT INTO ecommerce.orders (order_id, customer_id, order_date, status, shipping_fee, coupon_code) VALUES
(1001, 1, '2026-01-05 10:15:00', 'delivered', 0.00, 'WELCOME10'),
(1002, 2, '2026-01-07 14:22:00', 'delivered', 5.00, NULL),
(1003, 3, '2026-01-11 09:40:00', 'shipped', 0.00, 'GOLD20'),
(1004, 1, '2026-01-15 18:05:00', 'delivered', 0.00, NULL),
(1005, 5, '2026-01-19 11:30:00', 'delivered', 0.00, 'VIP50'),
(1006, 4, '2026-01-22 16:45:00', 'cancelled', 8.00, NULL),
(1007, 6, '2026-01-26 12:10:00', 'paid', 5.00, NULL),
(1008, 7, '2026-02-02 15:50:00', 'delivered', 0.00, NULL),
(1009, 5, '2026-02-05 19:20:00', 'delivered', 0.00, NULL),
(1010, 9, '2026-02-08 08:55:00', 'shipped', 0.00, 'WELCOME10'),
(1011, 3, '2026-02-11 20:15:00', 'pending', 5.00, NULL),
(1012, 11, '2026-02-14 13:00:00', 'delivered', 0.00, NULL)
ON CONFLICT (order_id) DO NOTHING;

INSERT INTO ecommerce.order_items (order_item_id, order_id, product_id, quantity, unit_price) VALUES
(1, 1001, 1, 1, 89.00),
(2, 1001, 4, 2, 28.00),
(3, 1002, 7, 1, 49.00),
(4, 1003, 3, 1, 129.00),
(5, 1003, 12, 1, 36.00),
(6, 1004, 9, 1, 38.00),
(7, 1004, 10, 1, 52.00),
(8, 1005, 6, 2, 68.00),
(9, 1005, 5, 1, 54.00),
(10, 1006, 2, 1, 45.00),
(11, 1007, 8, 2, 24.00),
(12, 1008, 2, 1, 45.00),
(13, 1008, 4, 1, 28.00),
(14, 1009, 1, 1, 89.00),
(15, 1009, 9, 2, 38.00),
(16, 1010, 11, 1, 95.00),
(17, 1011, 12, 2, 36.00),
(18, 1012, 3, 1, 129.00)
ON CONFLICT (order_item_id) DO NOTHING;

INSERT INTO ecommerce.payments (payment_id, order_id, payment_method, amount, payment_status, paid_at) VALUES
(501, 1001, 'upi', 145.00, 'captured', '2026-01-05 10:16:00'),
(502, 1002, 'card', 54.00, 'captured', '2026-01-07 14:23:00'),
(503, 1003, 'card', 165.00, 'captured', '2026-01-11 09:42:00'),
(504, 1004, 'upi', 90.00, 'captured', '2026-01-15 18:06:00'),
(505, 1005, 'netbanking', 190.00, 'captured', '2026-01-19 11:32:00'),
(506, 1006, 'card', 53.00, 'refunded', '2026-01-22 16:46:00'),
(507, 1007, 'upi', 53.00, 'captured', '2026-01-26 12:12:00'),
(508, 1008, 'upi', 73.00, 'captured', '2026-02-02 15:52:00'),
(509, 1009, 'card', 165.00, 'captured', '2026-02-05 19:21:00'),
(510, 1010, 'upi', 95.00, 'captured', '2026-02-08 08:57:00'),
(511, 1012, 'card', 129.00, 'captured', '2026-02-14 13:02:00')
ON CONFLICT (payment_id) DO NOTHING;

-- 3. COLLEGE SCHEMA (Project 1)
INSERT INTO college.departments (department_id, department_name, building) VALUES
(1, 'Computer Science', 'Turing Hall'),
(2, 'Data Science', 'Ada Block'),
(3, 'Mathematics', 'Ramanujan Wing'),
(4, 'Physics', 'Newton Center')
ON CONFLICT (department_id) DO NOTHING;

INSERT INTO college.instructors (instructor_id, full_name, email, department_id, hire_year) VALUES
(1, 'Dr. Revathi Sundaram', 'revathi@college.example', 1, 2016),
(2, 'Prof. Arvind Kumar', 'arvind@college.example', 1, 2019),
(3, 'Dr. Maya Menon', 'maya@college.example', 2, 2018),
(4, 'Dr. Joseph Xavier', 'joseph@college.example', 3, 2015),
(5, 'Prof. Kavitha Ramesh', 'kavitha@college.example', 4, 2021)
ON CONFLICT (instructor_id) DO NOTHING;

INSERT INTO college.courses (course_id, course_code, title, credits, department_id, instructor_id) VALUES
(101, 'CS101', 'Database Systems', 4, 1, 1),
(102, 'CS204', 'Algorithms and Data Structures', 4, 1, 2),
(103, 'DS110', 'Applied SQL Analytics', 3, 2, 3),
(104, 'MA105', 'Discrete Mathematics', 3, 3, 4),
(105, 'DS220', 'Machine Learning Foundations', 4, 2, 3),
(106, 'PH102', 'Computational Physics', 3, 4, NULL)
ON CONFLICT (course_id) DO NOTHING;

INSERT INTO college.students (student_id, full_name, email, department_id, enrollment_year, gpa) VALUES
(1, 'Nithya Balasubramanian', 'nithya@student.example', 1, 2024, 9.20),
(2, 'Surya Prakash', 'surya@student.example', 1, 2024, 8.65),
(3, 'Keerthana Rajan', 'keerthana@student.example', 2, 2025, 9.40),
(4, 'Aditya Nair', 'aditya@student.example', 2, 2024, 8.10),
(5, 'Rahul Sharma', 'rahul@student.example', 3, 2025, 7.85),
(6, 'Divyadharshini M', 'divya@student.example', 1, 2025, 8.95),
(7, 'Pranav Joshi', 'pranav@student.example', 4, 2024, 7.50),
(8, 'Shruti Iyer', 'shruti@student.example', 2, 2026, NULL)
ON CONFLICT (student_id) DO NOTHING;

INSERT INTO college.enrollments (enrollment_id, student_id, course_id, semester, grade, score) VALUES
(1, 1, 101, '2025-Fall', 'A+', 96),
(2, 1, 102, '2025-Fall', 'A', 91),
(3, 2, 101, '2025-Fall', 'B+', 84),
(4, 2, 104, '2025-Fall', 'A', 89),
(5, 3, 103, '2025-Fall', 'A+', 98),
(6, 3, 101, '2025-Fall', 'A', 90),
(7, 4, 103, '2025-Fall', 'B', 79),
(8, 4, 105, '2026-Spring', 'B+', 83),
(9, 5, 104, '2025-Fall', 'B', 77),
(10, 6, 101, '2026-Spring', 'A', 92),
(11, 6, 103, '2026-Spring', 'A+', 95),
(12, 7, 104, '2025-Fall', 'C+', 71)
ON CONFLICT (enrollment_id) DO NOTHING;

-- 4. BANKING SCHEMA (Project 3)
INSERT INTO banking.branches (branch_id, branch_name, city, ifsc_code) VALUES
(1, 'Adyar Main Branch', 'Chennai', 'SML000101'),
(2, 'Indiranagar Branch', 'Bengaluru', 'SML000204'),
(3, 'Banjara Hills Branch', 'Hyderabad', 'SML000309')
ON CONFLICT (branch_id) DO NOTHING;

INSERT INTO banking.customers (customer_id, full_name, phone, city, kyc_verified) VALUES
(1, 'Aravindhan S', '+91-90000-11111', 'Chennai', TRUE),
(2, 'Meenakshi Sundaram', '+91-90000-22222', 'Chennai', TRUE),
(3, 'Kiran Deshmukh', '+91-90000-33333', 'Bengaluru', TRUE),
(4, 'Zoya Merchant', '+91-90000-44444', 'Hyderabad', TRUE),
(5, 'Nikhil Varma', '+91-90000-55555', 'Bengaluru', FALSE)
ON CONFLICT (customer_id) DO NOTHING;

INSERT INTO banking.accounts (account_id, account_number, customer_id, branch_id, account_type, balance, opened_date, status) VALUES
(101, 'ACC-1001-SAV', 1, 1, 'savings', 45000.00, '2023-06-15', 'active'),
(102, 'ACC-1002-CHK', 1, 1, 'checking', 18500.00, '2024-01-20', 'active'),
(103, 'ACC-2001-SAV', 2, 1, 'savings', 92000.00, '2022-11-05', 'active'),
(104, 'ACC-3001-SAV', 3, 2, 'savings', 61000.00, '2023-09-12', 'active'),
(105, 'ACC-4001-CHK', 4, 3, 'checking', 31000.00, '2024-05-01', 'active'),
(106, 'ACC-5001-SAV', 5, 2, 'savings', 4200.00, '2025-08-19', 'frozen')
ON CONFLICT (account_id) DO NOTHING;

INSERT INTO banking.transactions (transaction_id, account_id, txn_type, amount, txn_timestamp, reference_note) VALUES
(1, 101, 'deposit', 15000.00, '2026-01-04 09:30:00', 'January salary credit'),
(2, 101, 'withdrawal', 3000.00, '2026-01-08 17:10:00', 'ATM cash withdrawal'),
(3, 101, 'transfer_out', 5000.00, '2026-01-12 11:20:00', 'Transfer to ACC-1002-CHK'),
(4, 102, 'transfer_in', 5000.00, '2026-01-12 11:20:00', 'Transfer from ACC-1001-SAV'),
(5, 103, 'deposit', 25000.00, '2026-01-14 14:05:00', 'Freelance invoice payment'),
(6, 104, 'withdrawal', 4500.00, '2026-01-18 12:45:00', 'Utility bill debit'),
(7, 105, 'deposit', 12000.00, '2026-01-22 10:00:00', 'Client retainer'),
(8, 103, 'transfer_out', 8000.00, '2026-01-28 16:40:00', 'Transfer to ACC-3001-SAV'),
(9, 104, 'transfer_in', 8000.00, '2026-01-28 16:40:00', 'Transfer from ACC-2001-SAV')
ON CONFLICT (transaction_id) DO NOTHING;

-- 5. EMPLOYEES SCHEMA (Project 4 & Window Functions)
INSERT INTO employees.departments (department_id, department_name, location, annual_budget) VALUES
(1, 'Engineering', 'Bengaluru', 950000.00),
(2, 'Data & Analytics', 'Chennai', 520000.00),
(3, 'Product Design', 'Bengaluru', 360000.00),
(4, 'Operations', 'Hyderabad', 280000.00)
ON CONFLICT (department_id) DO NOTHING;

INSERT INTO employees.employees (employee_id, full_name, job_title, department_id, manager_id, hire_date, salary, performance_score) VALUES
(1, 'Anitha Rajagopal', 'VP of Engineering', 1, NULL, '2020-04-01', 165000.00, 4.9),
(2, 'Vikramaditya Rao', 'Principal Database Architect', 1, 1, '2021-02-15', 145000.00, 4.8),
(3, 'Karthikeyan P', 'Senior Backend Engineer', 1, 2, '2022-07-10', 122000.00, 4.6),
(4, 'Shreya Chatterjee', 'Backend Engineer', 1, 2, '2023-09-01', 98000.00, 4.4),
(5, 'Murali Krishnan', 'Junior Software Engineer', 1, 3, '2025-01-15', 74000.00, 4.1),
(6, 'Neha Kapoor', 'Head of Analytics', 2, NULL, '2021-01-10', 142000.00, 4.8),
(7, 'Bala Murugan', 'Senior Data Analyst', 2, 6, '2022-05-20', 110000.00, 4.7),
(8, 'Pooja Nair', 'Analytics Engineer', 2, 6, '2023-06-12', 110000.00, 4.5),
(9, 'Tarun Malhotra', 'Junior Data Analyst', 2, 7, '2024-11-01', 72000.00, 4.2),
(10, 'Ritu Sen', 'Design Director', 3, NULL, '2021-08-01', 132000.00, 4.7),
(11, 'Gowtham V', 'Senior Product Designer', 3, 10, '2023-03-18', 102000.00, 4.5),
(12, 'Aishwarya Iyer', 'Operations Lead', 4, NULL, '2022-02-01', 96000.00, 4.6)
ON CONFLICT (employee_id) DO NOTHING;

INSERT INTO employees.salaries (salary_id, employee_id, effective_date, amount) VALUES
(1, 2, '2024-01-01', 132000.00),
(2, 2, '2025-01-01', 145000.00),
(3, 3, '2024-01-01', 112000.00),
(4, 3, '2025-01-01', 122000.00),
(5, 7, '2024-01-01', 98000.00),
(6, 7, '2025-01-01', 110000.00),
(7, 8, '2024-06-01', 100000.00),
(8, 8, '2025-06-01', 110000.00),
(9, 11, '2024-03-01', 92000.00),
(10, 11, '2025-03-01', 102000.00)
ON CONFLICT (salary_id) DO NOTHING;

INSERT INTO employees.projects (project_id, project_name, department_id, start_date, budget) VALUES
(1, 'Query Engine v2', 1, '2025-10-01', 180000.00),
(2, 'Warehouse Pipeline', 2, '2025-11-15', 140000.00),
(3, 'Learner Canvas UI', 3, '2026-01-05', 95000.00),
(4, 'Cloud Cost Audit', 4, '2026-01-20', 45000.00)
ON CONFLICT (project_id) DO NOTHING;

INSERT INTO employees.employee_projects (employee_id, project_id, role, hours_allocated) VALUES
(2, 1, 'Lead Architect', 20),
(3, 1, 'Core Developer', 35),
(4, 1, 'API Developer', 35),
(5, 1, 'QA & Tooling', 25),
(6, 2, 'Sponsor', 10),
(7, 2, 'Data Modeler', 30),
(8, 2, 'SQL Pipeline Lead', 35),
(9, 2, 'Dashboard Analyst', 25),
(10, 3, 'Design Lead', 15),
(11, 3, 'Interaction Designer', 35),
(12, 4, 'Operations Owner', 30)
ON CONFLICT (employee_id, project_id) DO NOTHING;

-- 6. SALES SCHEMA (Project 5 + Large Performance Dataset)
INSERT INTO sales.regions (region_id, region_name, country) VALUES
(1, 'South', 'India'),
(2, 'West', 'India'),
(3, 'North', 'India'),
(4, 'East', 'India')
ON CONFLICT (region_id) DO NOTHING;

INSERT INTO sales.customers (customer_id, customer_name, segment, region_id, created_at) VALUES
(1, 'BlueSky Retail', 'Enterprise', 1, '2025-01-12'),
(2, 'Coastal Traders', 'SMB', 1, '2025-03-08'),
(3, 'Deccan Mart', 'Mid-Market', 2, '2025-04-14'),
(4, 'Metro Supply Co', 'Enterprise', 2, '2025-05-22'),
(5, 'Northern Lights Ltd', 'SMB', 3, '2025-07-01'),
(6, 'Eastern Horizon', 'Mid-Market', 4, '2025-09-18'),
(7, 'Cauvery Goods', 'SMB', 1, '2025-11-02')
ON CONFLICT (customer_id) DO NOTHING;

INSERT INTO sales.products (product_id, sku, product_name, category, unit_price) VALUES
(1, 'SKU-101', 'Cloud Router Pro', 'Networking', 140.00),
(2, 'SKU-102', 'Smart Sensor Kit', 'IoT', 65.00),
(3, 'SKU-103', 'Thermal Label Printer', 'Hardware', 190.00),
(4, 'SKU-104', 'Barcode Scanner USB', 'Hardware', 85.00),
(5, 'SKU-105', 'Analytics Gateway', 'Networking', 240.00)
ON CONFLICT (product_id) DO NOTHING;

INSERT INTO sales.orders (order_id, customer_id, region_id, order_date, status) VALUES
(1, 1, 1, '2026-01-05', 'completed'),
(2, 2, 1, '2026-01-14', 'completed'),
(3, 3, 2, '2026-01-20', 'completed'),
(4, 1, 1, '2026-02-04', 'completed'),
(5, 4, 2, '2026-02-11', 'completed'),
(6, 5, 3, '2026-02-18', 'completed'),
(7, 2, 1, '2026-03-02', 'completed'),
(8, 6, 4, '2026-03-10', 'completed'),
(9, 4, 2, '2026-03-18', 'completed'),
(10, 7, 1, '2026-03-25', 'pending')
ON CONFLICT (order_id) DO NOTHING;

INSERT INTO sales.order_items (item_id, order_id, product_id, quantity, unit_price) VALUES
(1, 1, 1, 4, 140.00),
(2, 1, 2, 6, 65.00),
(3, 2, 4, 3, 85.00),
(4, 3, 3, 2, 190.00),
(5, 4, 5, 3, 240.00),
(6, 5, 1, 5, 140.00),
(7, 5, 3, 2, 190.00),
(8, 6, 2, 8, 65.00),
(9, 7, 1, 2, 140.00),
(10, 8, 4, 5, 85.00),
(11, 9, 5, 4, 240.00),
(12, 10, 2, 3, 65.00)
ON CONFLICT (item_id) DO NOTHING;

-- Larger 5,000-row table for realistic PostgreSQL EXPLAIN ANALYZE & indexing lessons
INSERT INTO sales.sales_events (event_id, customer_id, region_code, category, event_date, amount, channel)
SELECT
    gs AS event_id,
    ((gs - 1) % 250) + 1 AS customer_id,
    (ARRAY['SOUTH', 'WEST', 'NORTH', 'EAST'])[((gs - 1) % 4) + 1] AS region_code,
    (ARRAY['Networking', 'IoT', 'Hardware', 'Software', 'Accessories'])[((gs - 1) % 5) + 1] AS category,
    DATE '2025-01-01' + ((gs - 1) % 420) AS event_date,
    ROUND((25 + ((gs * 17) % 475) + ((gs % 10) * 0.5))::NUMERIC, 2) AS amount,
    (ARRAY['web', 'mobile', 'partner'])[((gs - 1) % 3) + 1] AS channel
FROM generate_series(1, 5000) AS gs
ON CONFLICT (event_id) DO NOTHING;
