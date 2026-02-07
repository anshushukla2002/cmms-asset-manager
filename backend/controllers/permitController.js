const pool = require('../config/db');

// 1. CREATE PERMIT (Updated to capture Departments)
exports.createPermit = async (req, res) => {
  try {
    const { asset_id, description, priority, receiver_name, receiver_department, valid_from, valid_to, nature_of_work, hazards, controls, ppe } = req.body;
    const user = req.user; 

    // Initial Status is OPEN
    const result = await pool.query(
      `INSERT INTO work_permits 
       (asset_id, description, receiver_name, priority, valid_from, valid_to, 
        nature_of_work, hazards, controls, ppe, 
        issued_by, issuer_department, receiver_department, 
        status, current_step) 
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, 'OPEN', 'OPEN') 
       RETURNING *`,
      [asset_id, description, receiver_name, priority, valid_from, valid_to, 
       nature_of_work || [], hazards || [], controls || [], ppe || [], 
       user.username, user.department, receiver_department]
    );

    res.json({ message: "Permit Requested", permit: result.rows[0] });
  } catch (err) { res.status(500).json({ error: err.message }); }
};

// 2. GET ALL PERMITS
exports.getAllPermits = async (req, res) => {
  try {
    const permits = await pool.query(`
      SELECT wp.*, a.name as asset_name, a.tag_number, a.location 
      FROM work_permits wp
      LEFT JOIN assets a ON wp.asset_id = a.id 
      ORDER BY wp.created_at DESC
    `);
    res.json(permits.rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
};

// 3. GET ASSET PERMITS
exports.getAssetPermits = async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM work_permits WHERE asset_id = $1 ORDER BY created_at DESC", [req.params.assetId]);
    res.json(result.rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
};

// 4. UPDATE STATUS (With Remarks History)
exports.updateStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { status, remark } = req.body;
        const user = req.user;
        
        // Append new remark to log
        const logEntry = `\n[${new Date().toLocaleString()}] ${user.username} (${user.role}) -> ${status}: ${remark || 'No remark'}`;

        await pool.query(
            "UPDATE work_permits SET status = $1, current_step = $1, remarks = COALESCE(remarks, '') || $2 WHERE id = $3", 
            [status, logEntry, id]
        );
        res.json({ message: "Status Updated" });
    } catch (err) { res.status(500).json({ error: err.message }); }
};

exports.closePermit = async (req, res) => {
    await pool.query("UPDATE work_permits SET status = 'CLOSED' WHERE id = $1", [req.params.id]);
    res.json({ message: "Closed" });
};