-- Enable UUID extension for unique secure IDs
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. ROLES ENUM (Defines the Hierarchy)
CREATE TYPE user_role AS ENUM (
    'SUPER_ADMIN', 'ADMIN', 'UNIT_HEAD', 'GM', 'HOD', 
    'MANAGER', 'PROCESS_MANAGER', 'PROCESS_SUPERVISOR', 
    'SAFETY_SUPERVISOR', 'ENGINEER', 'VIEWER'
);

-- 2. DEPARTMENTS
CREATE TABLE departments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) UNIQUE NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 3. USERS (The Core Table)
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    full_name VARCHAR(100) NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    phone VARCHAR(20),
    role user_role NOT NULL,
    department_id UUID REFERENCES departments(id),
    reports_to UUID REFERENCES users(id),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 4. ASSETS (Machines & Equipment)
CREATE TABLE assets (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) NOT NULL,
    description TEXT,
    department_id UUID REFERENCES departments(id),
    technical_drawing_path VARCHAR(255),
    created_by UUID REFERENCES users(id),
    is_approved BOOLEAN DEFAULT FALSE,
    approved_by UUID REFERENCES users(id),
    status VARCHAR(50) DEFAULT 'ACTIVE',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 5. WORK PERMITS (The Logic Engine)
CREATE TABLE work_permits (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    ticket_number SERIAL UNIQUE,
    asset_id UUID REFERENCES assets(id),
    type VARCHAR(50), 
    description TEXT NOT NULL,
    requested_by UUID REFERENCES users(id),
    assigned_engineer UUID REFERENCES users(id),
    process_supervisor UUID REFERENCES users(id),
    safety_supervisor UUID REFERENCES users(id),
    start_time TIMESTAMP,
    estimated_end_time TIMESTAMP,
    actual_end_time TIMESTAMP,
    status VARCHAR(50) DEFAULT 'DRAFT', 
    is_safety_bypassed BOOLEAN DEFAULT FALSE,
    rejection_reason TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 6. AUDIT LOGS (Security Tracking)
CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    actor_id UUID REFERENCES users(id),
    action_type VARCHAR(100) NOT NULL,
    details JSONB,
    ip_address VARCHAR(45),
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);