const pool = require('../config/db');

// 1. GET ALL ROLES
exports.getRoles = async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM roles ORDER BY level ASC");
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// 2. CREATE NEW ROLE (Fixed)
exports.createRole = async (req, res) => {
  try {
    const { role_name, level, description } = req.body;
    
    // Check Duplicate
    const check = await pool.query("SELECT * FROM roles WHERE role_name = $1", [role_name]);
    if (check.rows.length > 0) {
        // If it exists, return the existing one so the frontend can proceed
        return res.status(200).json(check.rows[0]); 
    }

    // Insert and RETURN the new object (Crucial for Frontend)
    const newRole = await pool.query(
      "INSERT INTO roles (role_name, level, description) VALUES ($1, $2, $3) RETURNING *",
      [role_name, level, description]
    );
    
    res.json(newRole.rows[0]);
  } catch (err) {
    console.error("Create Role Error:", err.message);
    res.status(500).json({ error: err.message });
  }
};

// 3. UPDATE ROLE
exports.updateRole = async (req, res) => {
  try {
    const { id } = req.params;
    const { role_name, level, description } = req.body;
    await pool.query(
      "UPDATE roles SET role_name = $1, level = $2, description = $3 WHERE id = $4",
      [role_name, level, description, id]
    );
    res.json({ message: "Role updated" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// 4. DELETE ROLE (Fixed to handle missing is_system safely)
exports.deleteRole = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Check if role is protected (System Role)
    const check = await pool.query("SELECT is_system FROM roles WHERE id = $1", [id]);
    
    if (check.rows.length > 0 && check.rows[0].is_system === true) {
      return res.status(400).json({ error: "Cannot delete System Roles" });
    }
    
    await pool.query("DELETE FROM roles WHERE id = $1", [id]);
    res.json({ message: "Role deleted" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};