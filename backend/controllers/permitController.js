const pool = require('../config/db');

// 1. CREATE PERMIT
exports.createPermit = async (req, res) => {
  try {
    const { asset_id, description, priority, receiver_name, receiver_department, valid_from, valid_to, nature_of_work, hazards, controls, ppe } = req.body;
    const user = req.user; 

    const result = await pool.query(
      `INSERT INTO work_permits 
       (asset_id, description, receiver_name, priority, valid_from, valid_to, 
        nature_of_work, hazards, controls, ppe, 
        issued_by, issuer_department, receiver_department, 
        status, current_step, created_at) 
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, 'OPEN', 'OPEN', NOW()) 
       RETURNING *`,
      [
        asset_id, description, receiver_name, priority, valid_from, valid_to, 
        nature_of_work || [],  
        hazards || [],         
        controls || [],        
        ppe || [],             
        user.username, user.department, receiver_department
      ]
    );

    res.json({ message: "Permit Requested", permit: result.rows[0] });
  } catch (err) { 
    console.error("Create Error:", err); 
    res.status(500).json({ error: err.message }); 
  }
};

// 2. GET ALL PERMITS
exports.getAllPermits = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT wp.*, a.tag_number, a.name as asset_name 
      FROM work_permits wp
      LEFT JOIN assets a ON wp.asset_id = a.id 
      WHERE wp.status != 'DELETED'
      ORDER BY wp.created_at DESC
    `);
    res.json(result.rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
};

// 3. GET SINGLE PERMIT
exports.getPermitById = async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(`
      SELECT wp.*, a.tag_number, a.name as asset_name 
      FROM work_permits wp
      LEFT JOIN assets a ON wp.asset_id = a.id 
      WHERE wp.id = $1`, [id]);
    
    if (result.rows.length === 0) return res.status(404).json({ error: "Permit not found" });
    res.json(result.rows[0]);
  } catch (err) { res.status(500).json({ error: err.message }); }
};

// 4. GET ASSET PERMITS
exports.getAssetPermits = async (req, res) => {
  try {
    // Handle both assetId (from route) or id (generic)
    const id = req.params.assetId || req.params.id;
    const result = await pool.query(
      "SELECT * FROM work_permits WHERE asset_id = $1 AND status != 'DELETED' ORDER BY created_at DESC", 
      [id]
    );
    res.json(result.rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
};

// 5. UPDATE STATUS (*** COMPLETED TIME LOGIC ADDED ***)
exports.updateStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { status, remark } = req.body;
        const user = req.user;
        const logEntry = `\n[${new Date().toLocaleString()}] ${user.username}: ${status} - ${remark || ''}`;

        // A. SAFETY CLEARANCE: Freeze Safety Time
        if (status === 'APPROVED') {
             await pool.query(
                "UPDATE work_permits SET status = $1, safety_approved_at = NOW(), remarks = COALESCE(remarks, '') || $2 WHERE id = $3",
                [status, logEntry, id]
            );
        }
        // B. START WORK: Freeze Start Time
        else if (status === 'IN PROGRESS') {
            await pool.query(
                "UPDATE work_permits SET status = $1, valid_from = NOW(), remarks = COALESCE(remarks, '') || $2 WHERE id = $3",
                [status, logEntry, id]
            );
        }
        // C. COMPLETE JOB: Freeze Completion Time (NEW LOGIC)
        else if (status === 'COMPLETED') {
            await pool.query(
                "UPDATE work_permits SET status = $1, work_completed_at = NOW(), remarks = COALESCE(remarks, '') || $2 WHERE id = $3",
                [status, logEntry, id]
            );
        }
        // D. OTHER
        else {
            await pool.query(
                "UPDATE work_permits SET status = $1, remarks = COALESCE(remarks, '') || $2 WHERE id = $3",
                [status, logEntry, id]
            );
        }
        
        res.json({ message: "Status Updated Successfully" });
    } catch (err) { res.status(500).json({ error: err.message }); }
};

// 6. DELETE PERMIT
exports.deletePermit = async (req, res) => {
    try {
        const { id } = req.params;
        await pool.query("UPDATE work_permits SET status = 'DELETED' WHERE id = $1", [id]);
        res.json({ message: "Permit Deleted Successfully" });
    } catch (err) { res.status(500).json({ error: err.message }); }
};

// 7. CLOSE PERMIT
exports.closePermit = async (req, res) => {
    try {
        const { id } = req.params;
        await pool.query("UPDATE work_permits SET status = 'CLOSED' WHERE id = $1", [id]);
        res.json({ message: "Permit Closed" });
    } catch (err) { res.status(500).json({ error: err.message }); }
};