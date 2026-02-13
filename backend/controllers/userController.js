const pool = require('../config/db');
const bcrypt = require('bcryptjs');

// 1. GET ALL USERS
exports.getAllUsers = async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM users ORDER BY id ASC");
    const safeUsers = result.rows.map(user => {
        const { password_hash, ...safeData } = user;
        return safeData;
    });
    res.json(safeUsers);
  } catch (err) { res.status(500).json({ error: err.message }); }
};

// 2. CREATE USER (SuperAdmin OR Manage Users Permission)
exports.createUser = async (req, res) => {
  try {
    const requesterId = req.user.id;
    const { username, password, full_name, role, department } = req.body;

    // Security Check
    const requesterRes = await pool.query("SELECT role, perm_manage_users FROM users WHERE id = $1", [requesterId]);
    if (requesterRes.rows.length === 0) return res.status(403).json({ error: "Access Denied" });
    const reqUser = requesterRes.rows[0];

    // Allow if SuperAdmin OR has Permission
    if (reqUser.role !== 'SuperAdmin' && !reqUser.perm_manage_users) {
        return res.status(403).json({ error: "Access Denied: You do not have permission to create users." });
    }

    // Check duplicate
    const userExist = await pool.query("SELECT * FROM users WHERE username = $1", [username]);
    if (userExist.rows.length > 0) return res.status(400).json({ error: "Username already exists" });

    const salt = await bcrypt.genSalt(10);
    const hash = await bcrypt.hash(password, salt);
    
    const newUser = await pool.query(
      "INSERT INTO users (username, password_hash, full_name, role, department, is_active) VALUES ($1, $2, $3, $4, $5, true) RETURNING *",
      [username, hash, full_name, role, department || null]
    );
    res.json(newUser.rows[0]);
  } catch (err) { res.status(500).json({ error: err.message }); }
};

// 3. UPDATE SINGLE USER (Profile/Role)
exports.updateUser = async (req, res) => {
    try {
        const { id } = req.params;
        const { full_name, username, department, role, password } = req.body;
        const requesterId = req.user.id;

        const requesterRes = await pool.query("SELECT role, perm_manage_users FROM users WHERE id = $1", [requesterId]);
        const reqUser = requesterRes.rows[0];

        if (reqUser.role !== 'SuperAdmin' && !reqUser.perm_manage_users) {
            return res.status(403).json({ error: "Access Denied" });
        }

        // Prevent editing SuperAdmin
        const targetRes = await pool.query("SELECT role FROM users WHERE id = $1", [id]);
        if (targetRes.rows.length > 0 && targetRes.rows[0].role === 'SuperAdmin' && reqUser.role !== 'SuperAdmin') {
            return res.status(403).json({ error: "Cannot edit System Owner." });
        }

        let query = `UPDATE users SET full_name = $1, username = $2, department = $3, role = $4 WHERE id = $5`;
        let params = [full_name, username, department, role, id];

        if (password && password.trim() !== "") {
            const salt = await bcrypt.genSalt(10);
            const hash = await bcrypt.hash(password, salt);
            query = `UPDATE users SET full_name = $1, username = $2, department = $3, role = $4, password_hash = $5 WHERE id = $6`;
            params = [full_name, username, department, role, hash, id];
        }

        await pool.query(query, params);
        res.json({ message: "User updated successfully" });

    } catch (err) { res.status(500).json({ error: err.message }); }
};

// 4. BATCH UPDATE PERMISSIONS
exports.updateBatchPermissions = async (req, res) => {
    const client = await pool.connect();
    try {
        const { users } = req.body; 
        const requesterId = req.user.id;

        const requesterRes = await client.query("SELECT role, perm_manage_users FROM users WHERE id = $1", [requesterId]);
        const reqUser = requesterRes.rows[0];

        if (reqUser.role !== 'SuperAdmin' && !reqUser.perm_manage_users) {
            return res.status(403).json({ error: "Access Denied" });
        }

        await client.query('BEGIN');
        for (const u of users) {
            if (u.role === 'SuperAdmin') continue; 
            await client.query(
                `UPDATE users SET 
                 perm_add_assets=$1, perm_import_assets=$2, perm_upload_docs=$3, 
                 perm_manage_users=$4, perm_view_all=$5, perm_request_permit=$6,
                 perm_approve_safety=$7, perm_start_work=$8, perm_perform_maintenance=$9
                 WHERE id=$10`,
                [u.perm_add_assets, u.perm_import_assets, u.perm_upload_docs, u.perm_manage_users, u.perm_view_all, u.perm_request_permit, u.perm_approve_safety, u.perm_start_work, u.perm_perform_maintenance, u.id]
            );
        }
        await client.query('COMMIT');
        res.json({ message: "Permissions Updated" });
    } catch (err) {
        await client.query('ROLLBACK');
        res.status(500).json({ error: err.message });
    } finally { client.release(); }
};

// 5. DELETE USER (STRICTLY SUPERADMIN ONLY)
exports.deleteUser = async (req, res) => {
    try {
        const requesterId = req.user.id;
        const requesterRes = await pool.query("SELECT role FROM users WHERE id = $1", [requesterId]);
        
        // Strict Check
        if (requesterRes.rows[0].role !== 'SuperAdmin') {
            return res.status(403).json({ error: "Only System Owner (SuperAdmin) can delete users." });
        }

        const { id } = req.params;
        const target = await pool.query("SELECT role FROM users WHERE id = $1", [id]);
        if (target.rows.length > 0 && target.rows[0].role === 'SuperAdmin') {
            return res.status(403).json({ error: "Cannot delete System Owner." });
        }

        await pool.query("DELETE FROM users WHERE id = $1", [id]);
        res.json({ message: "User deleted" });
    } catch (err) { res.status(500).json({ error: err.message }); }
};

// 6. TOGGLE STATUS (SuperAdmin OR Manage Users)
exports.toggleUserStatus = async (req, res) => {
    try {
        const requesterId = req.user.id;
        const requesterRes = await pool.query("SELECT role, perm_manage_users FROM users WHERE id = $1", [requesterId]);
        const reqUser = requesterRes.rows[0];

        if (reqUser.role !== 'SuperAdmin' && !reqUser.perm_manage_users) {
            return res.status(403).json({ error: "Access Denied" });
        }

        const { id } = req.params;
        const target = await pool.query("SELECT role, is_active FROM users WHERE id = $1", [id]);
        
        if (target.rows.length === 0) return res.status(404).json({ error: "User not found" });
        if (target.rows[0].role === 'SuperAdmin') return res.status(403).json({ error: "Cannot deactivate System Owner." });

        const newStatus = !target.rows[0].is_active;
        await pool.query("UPDATE users SET is_active = $1 WHERE id = $2", [newStatus, id]);
        res.json({ message: "Status Updated", newStatus });
    } catch (err) { res.status(500).json({ error: err.message }); }
};