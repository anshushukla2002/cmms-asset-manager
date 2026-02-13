const pool = require('../config/db');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const SECRET_KEY = process.env.JWT_SECRET || "cmms_pro_secure_key_2026";

// 1. LOGIN
exports.login = async (req, res) => {
  try {
    const { username, password } = req.body;

    // A. Get User
    const userRes = await pool.query("SELECT * FROM users WHERE username = $1", [username]);
    if (userRes.rows.length === 0) return res.status(400).json({ error: "User not found" });

    const user = userRes.rows[0];

    // B. Check Password
    const validPass = await bcrypt.compare(password, user.password_hash);
    if (!validPass) return res.status(400).json({ error: "Invalid password" });

    // C. Check Active Status
    if (!user.is_active) return res.status(403).json({ error: "Account Deactivated" });

    // D. Generate Token
    const token = jwt.sign(
      { id: user.id, role: user.role, username: user.username },
      SECRET_KEY, 
      { expiresIn: "12h" }
    );

    // E. Define Permissions (Matrix)
    const isSuper = user.role === 'SuperAdmin';
    const permissions = {
        perm_add_assets: isSuper || user.perm_add_assets,
        perm_import_assets: isSuper || user.perm_import_assets,
        perm_upload_docs: isSuper || user.perm_upload_docs,
        perm_manage_users: isSuper || user.perm_manage_users,
        perm_view_all: isSuper || user.perm_view_all,
        perm_request_permit: isSuper || user.perm_request_permit,
        perm_approve_safety: isSuper || user.perm_approve_safety,
        perm_start_work: isSuper || user.perm_start_work,
        perm_perform_maintenance: isSuper || user.perm_perform_maintenance
    };

    // F. Send Response
    res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        full_name: user.full_name,
        role: user.role,
        department: user.department,
        permissions: permissions
      }
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Login Server Error" });
  }
};

// 2. GET CURRENT USER (FIXED: removed the duplicate bad function)
exports.getMe = async (req, res) => {
    try {
        // req.user is set by authMiddleware
        const userRes = await pool.query("SELECT * FROM users WHERE id = $1", [req.user.id]);
        
        if (userRes.rows.length === 0) return res.status(404).json({ error: "User not found" });
        const user = userRes.rows[0];
        
        // Re-calculate Permissions (Logic must match Login)
        const isSuper = user.role === 'SuperAdmin';
        const permissions = {
            perm_add_assets: isSuper || user.perm_add_assets,
            perm_import_assets: isSuper || user.perm_import_assets,
            perm_upload_docs: isSuper || user.perm_upload_docs,
            perm_manage_users: isSuper || user.perm_manage_users,
            perm_view_all: isSuper || user.perm_view_all,
            perm_request_permit: isSuper || user.perm_request_permit,
            perm_approve_safety: isSuper || user.perm_approve_safety,
            perm_start_work: isSuper || user.perm_start_work,
            perm_perform_maintenance: isSuper || user.perm_perform_maintenance
        };

        // Send back the exact structure App.jsx expects
        res.json({
            id: user.id,
            username: user.username,
            full_name: user.full_name,
            role: user.role,
            department: user.department,
            permissions: permissions 
        });

    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Server Error" });
    }
};