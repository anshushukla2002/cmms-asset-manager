const pool = require('../config/db');
const bcrypt = require('bcryptjs');

// 1. GET ALL USERS (Public to authenticated users, but useful for lookups)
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

// 2. CREATE USER (RESTRICTED)
exports.createUser = async (req, res) => {
  try {
    const requester = req.user; // From Auth Middleware
    if (requester.role !== 'SuperAdmin' && requester.role !== 'Admin') {
        return res.status(403).json({ error: "Access Denied: Only Admins can create users." });
    }

    const { username, password, full_name, role, department } = req.body;
    const salt = await bcrypt.genSalt(10);
    const hash = await bcrypt.hash(password, salt);
    
    const newUser = await pool.query(
      "INSERT INTO users (username, password_hash, full_name, role, department, is_active) VALUES ($1, $2, $3, $4, $5, true) RETURNING *",
      [username, hash, full_name, role, department || null]
    );
    res.json(newUser.rows[0]);
  } catch (err) { res.status(500).json({ error: err.message }); }
};

// 3. UPDATE PERMISSIONS (STRICTLY RESTRICTED)
exports.updatePermissions = async (req, res) => {
    try {
        const requester = req.user;
        // SECURITY CHECK
        if (requester.role !== 'SuperAdmin' && requester.role !== 'Admin') {
            return res.status(403).json({ error: "Access Denied: Only Admins can edit permissions." });
        }

        const { id } = req.params;
        const { 
            perm_add_assets, perm_import_assets, perm_upload_docs, 
            perm_manage_users, perm_view_all, perm_request_permit, 
            perm_approve_safety, perm_start_work 
        } = req.body;

        await pool.query(
            `UPDATE users SET 
             perm_add_assets=$1, perm_import_assets=$2, perm_upload_docs=$3, 
             perm_manage_users=$4, perm_view_all=$5, perm_request_permit=$6, 
             perm_approve_safety=$7, perm_start_work=$8
             WHERE id=$9`,
            [
                perm_add_assets, perm_import_assets, perm_upload_docs, 
                perm_manage_users, perm_view_all, perm_request_permit, 
                perm_approve_safety, perm_start_work, id
            ]
        );
        res.json({ message: "Permissions Updated" });
    } catch (err) { res.status(500).json({ error: err.message }); }
};

// 4. DELETE USER (SUPERADMIN ONLY)
exports.deleteUser = async (req, res) => {
    try {
        if (req.user.role !== 'SuperAdmin') return res.status(403).json({ error: "Only SuperAdmin can delete users." });
        await pool.query("DELETE FROM users WHERE id = $1", [req.params.id]); 
        res.json({ message: "Deleted" }); 
    } 
    catch(err) { res.status(500).json({ error: err.message }); }
};

// 5. TOGGLE STATUS
exports.toggleUserStatus = async (req, res) => {
    try { 
        if (req.user.role !== 'SuperAdmin' && req.user.role !== 'Admin') return res.status(403).json({ error: "Access Denied" });
        await pool.query("UPDATE users SET is_active = $1 WHERE id = $2", [req.body.is_active, req.params.id]); 
        res.json({ message: "Status Updated" }); 
    }
    catch(err) { res.status(500).json({ error: err.message }); }
};