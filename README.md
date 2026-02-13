CMMS Asset Manager - Installation Guide
This is a complete guide to setting up the Computerized Maintenance Management System (CMMS) from scratch.

1. Prerequisites
Before starting, ensure you have the following installed on your computer:

Node.js & npm (Latest LTS version)

Download Node.js

PostgreSQL (Database)

Download PostgreSQL

During installation, remember the password you set for the 'postgres' user.

Git

Download Git

2. Database Setup
Open pgAdmin 4 (installed with PostgreSQL) or use the terminal.

Create a new database named cmms_db.

Open the Query Tool for cmms_db and run the following SQL script to create the required tables:

SQL
-- 1. Users & Permissions
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    full_name VARCHAR(100),
    role VARCHAR(50) DEFAULT 'User', -- 'SuperAdmin', 'Admin', 'User'
    department VARCHAR(100),
    is_active BOOLEAN DEFAULT TRUE,
    
    -- Permission Matrix Columns
    perm_add_assets BOOLEAN DEFAULT FALSE,
    perm_import_assets BOOLEAN DEFAULT FALSE,
    perm_upload_docs BOOLEAN DEFAULT FALSE,
    perm_manage_users BOOLEAN DEFAULT FALSE,
    perm_view_all BOOLEAN DEFAULT TRUE,
    perm_request_permit BOOLEAN DEFAULT FALSE,
    perm_approve_safety BOOLEAN DEFAULT FALSE,
    perm_start_work BOOLEAN DEFAULT FALSE,
    
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. Assets
CREATE TABLE assets (
    id SERIAL PRIMARY KEY,
    tag_number VARCHAR(100) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    serial_number VARCHAR(100),
    model VARCHAR(100),
    category VARCHAR(100),
    department VARCHAR(100),
    location VARCHAR(100),
    section VARCHAR(100),
    sub_section VARCHAR(100),
    specs JSONB DEFAULT '{}', -- Stores technical specs
    created_by VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 3. Asset Documents
CREATE TABLE asset_documents (
    id SERIAL PRIMARY KEY,
    asset_id INTEGER REFERENCES assets(id) ON DELETE CASCADE,
    file_name VARCHAR(255) NOT NULL,
    file_path TEXT NOT NULL,
    file_type VARCHAR(50),
    uploaded_by VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 4. Work Permits (PTW)
CREATE TABLE work_permits (
    id SERIAL PRIMARY KEY,
    asset_id INTEGER REFERENCES assets(id) ON DELETE CASCADE,
    description TEXT NOT NULL,
    priority VARCHAR(50) DEFAULT 'Medium', -- 'Low', 'Medium', 'High', 'Critical'
    
    -- Workflow
    receiver_name VARCHAR(100),
    receiver_department VARCHAR(100),
    issuer_department VARCHAR(100),
    issued_by VARCHAR(100),
    
    -- Status Tracking
    status VARCHAR(50) DEFAULT 'OPEN', -- 'OPEN', 'SAFETY_PENDING', 'SAFETY_CLEARED', 'WORK_STARTED', 'CLOSED'
    current_step VARCHAR(100),
    remarks TEXT,
    
    -- Details
    valid_from TIMESTAMP,
    valid_to TIMESTAMP,
    nature_of_work TEXT[], -- Array of strings
    hazards TEXT[],
    controls TEXT[],
    ppe TEXT[],
    
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 5. Maintenance Schedules
CREATE TABLE maintenance_schedules (
    id SERIAL PRIMARY KEY,
    asset_id INTEGER REFERENCES assets(id) ON DELETE CASCADE,
    task_name VARCHAR(255) NOT NULL,
    frequency VARCHAR(100), -- 'Daily', 'Weekly', 'Monthly', etc.
    next_due_date DATE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 6. Roles (Optional, for hierarchy reference)
CREATE TABLE roles (
    id SERIAL PRIMARY KEY,
    role_name VARCHAR(50) UNIQUE NOT NULL,
    level INTEGER, -- 1=SuperAdmin, 2=Admin, etc.
    description TEXT
);

-- INITIAL SUPERADMIN (Password: 'admin123')
INSERT INTO users (username, password_hash, full_name, role, department, perm_manage_users, perm_add_assets, perm_view_all)
VALUES ('admin', '$2b$10$YourHashedPasswordHere...', 'System Administrator', 'SuperAdmin', 'Management', TRUE, TRUE, TRUE);
(Note: You will need to generate a real bcrypt hash for the initial password or register a new user via the API if testing).

3. Backend Installation
Open your terminal and navigate to the project folder.

Navigate to backend:

Bash
cd backend
Initialize Node Project (if package.json is missing):

Bash
npm init -y
Install Dependencies:

Bash
npm install express cors pg dotenv bcryptjs jsonwebtoken multer
Install Dev Tool (Optional, for auto-restart):

Bash
npm install --save-dev nodemon
Configure Environment Variables: Create a file named .env inside the backend folder and paste this:

Code snippet
PORT=5000
# Database Config
DB_USER=postgres
DB_PASSWORD=your_postgres_password
DB_HOST=localhost
DB_PORT=5432
DB_NAME=cmms_db
# Security
JWT_SECRET=cmms_pro_secure_key_2026
(Replace your_postgres_password with your actual DB password).

Create Uploads Folder: Create a folder named uploads inside backend. This is where documents will be saved.

4. Frontend Installation
Navigate to frontend (from root):

Bash
cd ../frontend
Install Dependencies:

Bash
npm install
If npm install fails or package.json is missing, run this manually:

Bash
npm install react react-dom react-router-dom axios lucide-react xlsx
npm install -D vite @vitejs/plugin-react tailwindcss postcss autoprefixer
Setup Tailwind CSS: If you haven't initialized Tailwind yet:

Bash
npx tailwindcss init -p
(Ensure your tailwind.config.js is configured to look at ./src/**/*.{js,jsx,ts,tsx}).

5. Running the Project
You need two open terminals.

Terminal 1: Backend

Bash
cd backend
node server.js
# OR if you installed nodemon:
# npx nodemon server.js
Expected Output: Server running on port 5000

Terminal 2: Frontend

Bash
cd frontend
npm run dev
Expected Output: Local: http://localhost:5173/

Open your browser and go to http://localhost:5173/.

6. Default Login
Since the database is fresh, you must insert a SuperAdmin manually into the DB (using the SQL above) OR use the registration page if you have one enabled for initial setup.

Recommended Initial SQL Insert for Admin: (Password is admin123)

SQL
INSERT INTO users (username, password_hash, full_name, role, department, is_active, perm_manage_users, perm_add_assets)
VALUES ('admin', '$2b$10$K7L1J.d/5.k/..hashed..hash..', 'Super Admin', 'SuperAdmin', 'IT', TRUE, TRUE, TRUE);
(Note: Use a bcrypt generator online to generate a hash for 'admin123' if you need a quick start).
