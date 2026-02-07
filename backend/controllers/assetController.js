const pool = require('../config/db');
const fs = require('fs');
const path = require('path');

// --- HELPER: Permission Checker ---
const checkPermission = async (user, assetDept) => {
    const globalAdmins = ['SuperAdmin', 'Unit Head', 'General Manager', 'Admin', 'Administrator'];
    if (globalAdmins.includes(user.role)) return true;
    try {
        const roleRes = await pool.query("SELECT level FROM roles WHERE role_name = $1", [user.role]);
        if (roleRes.rows.length === 0) return false;
        const level = roleRes.rows[0].level;
        if (level <= 2) return true;
        if (level === 3) return user.department === assetDept;
    } catch (err) { console.error(err); }
    return false;
};

//================= MAINTENANCE SCHEDULES (NEW) =================

// 1. GET SCHEDULES
exports.getMaintenance = async (req, res) => {
    try {
        const result = await pool.query("SELECT * FROM maintenance_schedules WHERE asset_id = $1 ORDER BY next_due_date ASC", [req.params.id]);
        res.json(result.rows);
    } catch (err) { res.status(500).json({ error: err.message }); }
};

// 2. ADD SCHEDULE (Protected by perm_add_assets)
exports.addMaintenance = async (req, res) => {
    try {
        const { task_name, frequency, next_due_date } = req.body;
        const { id } = req.params; // asset_id
        const user = req.user; // from token

        // STRICT PERMISSION CHECK (DB Lookup to be sure)
        const userRes = await pool.query("SELECT perm_add_assets, role, department FROM users WHERE id = $1", [user.id]);
        const uData = userRes.rows[0];
        const assetRes = await pool.query("SELECT department FROM assets WHERE id = $1", [id]);
        if(assetRes.rows.length === 0) return res.status(404).json({error: "Asset not found"});

        const isSuper = ['SuperAdmin', 'Unit Head', 'Admin', 'Administrator'].includes(uData.role);
        const hasPerm = uData.perm_add_assets;
        const sameDept = uData.department === assetRes.rows[0].department;

        // Rule: Must be SuperAdmin OR (Have Permission AND Be in Same Dept)
        if (!isSuper && (!hasPerm || !sameDept)) {
            return res.status(403).json({ error: "Access Denied: You need 'Add Asset' permission for this department." });
        }

        const newItem = await pool.query(
            "INSERT INTO maintenance_schedules (asset_id, task_name, frequency, next_due_date) VALUES ($1, $2, $3, $4) RETURNING *",
            [id, task_name, frequency, next_due_date]
        );
        res.json(newItem.rows[0]);
    } catch (err) { res.status(500).json({ error: err.message }); }
};

// 3. DELETE SCHEDULE
exports.deleteMaintenance = async (req, res) => {
    try {
        const { itemId } = req.params;
        // Simple check: if they can add, they can delete
        await pool.query("DELETE FROM maintenance_schedules WHERE id = $1", [itemId]);
        res.json({ message: "Deleted" });
    } catch (err) { res.status(500).json({ error: err.message }); }
};

// 1. GET ASSETS
exports.getAllAssets = async (req, res) => {
    try {
        const result = await pool.query("SELECT * FROM assets ORDER BY id DESC LIMIT 2000"); 
        res.json(result.rows);
    } catch (err) { res.status(500).json({ error: err.message }); }
};

// 2. CREATE ASSET
exports.createAsset = async (req, res) => {
    try {
        const { name, tag_number, serial_number, model, category, department, location, section, sub_section, specs } = req.body;
        const user = req.user;
        const allowed = await checkPermission(user, department);
        if (!allowed) return res.status(403).json({ error: `Access Denied for Department: ${department}` });

        const newAsset = await pool.query(
            `INSERT INTO assets (name, tag_number, serial_number, model, category, department, location, section, sub_section, specs, created_by) 
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING *`,
            [name, tag_number, serial_number, model, category, department, location, section, sub_section, specs || {}, user.username]
        );
        res.json(newAsset.rows[0]);
    } catch (err) { res.status(500).json({ error: err.message }); }
};

// 3. BATCH IMPORT (UPDATED FOR DETAILED REPORTING)
exports.importBatch = async (req, res) => {
    const client = await pool.connect();
    try {
        const { assets } = req.body;
        const user = req.user;
        let successCount = 0;
        let failCount = 0;
        let errors = [];
        const deptPermissions = {}; 

        for (const [index, item] of assets.entries()) {
            const rowNum = index + 1;
            const dept = item.department || user.department; 

            // Validation
            if (!item.name || !item.tag_number || !dept) {
                failCount++;
                errors.push(`Row ${rowNum}: Missing Name, Tag, or Dept.`);
                continue;
            }

            // Permission Check (Cached)
            if (deptPermissions[dept] === undefined) deptPermissions[dept] = await checkPermission(user, dept);
            if (!deptPermissions[dept]) {
                failCount++;
                errors.push(`Row ${rowNum}: Access Denied for Dept '${dept}'`);
                continue;
            }

            try {
                await client.query(
                    `INSERT INTO assets (name, tag_number, serial_number, model, category, department, location, section, sub_section, specs, created_by) 
                     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
                    [item.name, item.tag_number, item.serial_number, item.model, item.category || 'General', dept, item.location, item.section, item.sub_section, item.specs || {}, user.username]
                );
                successCount++;
            } catch (e) {
                failCount++;
                // Handle Duplicate Tags Specifically
                let errMsg = e.code === '23505' ? `Duplicate Tag '${item.tag_number}'` : `DB Error: ${e.message}`;
                errors.push(`Row ${rowNum}: ${errMsg}`);
            }
        }
        
        // RETURN STRUCTURED DATA FOR FRONTEND
        res.json({ 
            success: successCount, 
            failed: failCount, 
            errors: errors.slice(0, 20) // Send top 20 errors
        });

    } catch (err) { res.status(500).json({ error: err.message }); } finally { client.release(); }
};

// 4. DELETE ASSET
exports.deleteAsset = async (req, res) => {
    try {
        const { id } = req.params;
        const user = req.user;
        const assetRes = await pool.query("SELECT department FROM assets WHERE id = $1", [id]);
        if (assetRes.rows.length === 0) return res.status(404).json({ error: "Not found" });
        if (!(await checkPermission(user, assetRes.rows[0].department))) return res.status(403).json({ error: "Access Denied" });
        await pool.query("DELETE FROM assets WHERE id = $1", [id]);
        res.json({ message: "Deleted" });
    } catch (err) { res.status(500).json({ error: err.message }); }
};

// ================= DOCUMENT MANAGEMENT =================

// A. UPLOAD NEW FILE
exports.uploadDocument = async (req, res) => {
    try {
        const { id } = req.params; 
        const user = req.user;
        const assetRes = await pool.query("SELECT department FROM assets WHERE id = $1", [id]);
        if (assetRes.rows.length === 0) return res.status(404).json({ error: "Asset not found" });
        
        if (!(await checkPermission(user, assetRes.rows[0].department))) {
            if(req.file) fs.unlinkSync(req.file.path); 
            return res.status(403).json({ error: "Access Denied" });
        }
        
        const fileType = path.extname(req.file.originalname).substring(1).toLowerCase(); 
        await pool.query("INSERT INTO asset_documents (asset_id, file_name, file_path, file_type, uploaded_by) VALUES ($1, $2, $3, $4, $5)", [id, req.file.originalname, req.file.path, fileType, user.username]);
        res.json({ message: "Uploaded" });
    } catch (err) { res.status(500).json({ error: err.message }); }
};

// B. GET DOCUMENTS FOR AN ASSET
exports.getAssetDocuments = async (req, res) => {
    try {
        const result = await pool.query("SELECT * FROM asset_documents WHERE asset_id = $1 ORDER BY id DESC", [req.params.id]);
        res.json(result.rows);
    } catch (err) { res.status(500).json({ error: err.message }); }
};

// C. GET LIBRARY
exports.getGlobalDocuments = async (req, res) => {
    try {
        const user = req.user;
        const globalAdmins = ['SuperAdmin', 'Unit Head', 'General Manager', 'Admin', 'Administrator'];
        let query = "";
        let params = [];

        if (globalAdmins.includes(user.role)) {
            query = `SELECT DISTINCT ON (file_path) id, file_name, file_type, uploaded_by, created_at FROM asset_documents ORDER BY file_path, id DESC LIMIT 500`;
        } else {
            query = `SELECT DISTINCT ON (d.file_path) d.id, d.file_name, d.file_type, d.uploaded_by, d.created_at FROM asset_documents d JOIN assets a ON d.asset_id = a.id WHERE a.department = $1 ORDER BY d.file_path, d.id DESC LIMIT 500`;
            params = [user.department];
        }
        const result = await pool.query(query, params);
        res.json(result.rows);
    } catch (err) { res.status(500).json({ error: err.message }); }
};

// D. LINK EXISTING DOCUMENT
exports.linkExistingDocument = async (req, res) => {
    try {
        const { id } = req.params; 
        const { source_doc_id } = req.body; 
        const user = req.user;

        const assetRes = await pool.query("SELECT department FROM assets WHERE id = $1", [id]);
        if (assetRes.rows.length === 0) return res.status(404).json({ error: "Target Asset not found" });
        if (!(await checkPermission(user, assetRes.rows[0].department))) return res.status(403).json({ error: "Access Denied" });

        const sourceRes = await pool.query("SELECT file_name, file_path, file_type FROM asset_documents WHERE id = $1", [source_doc_id]);
        if (sourceRes.rows.length === 0) return res.status(404).json({ error: "Source document not found" });
        
        const { file_name, file_path, file_type } = sourceRes.rows[0];
        await pool.query("INSERT INTO asset_documents (asset_id, file_name, file_path, file_type, uploaded_by) VALUES ($1, $2, $3, $4, $5)", [id, file_name, file_path, file_type, user.username]);

        res.json({ message: "Linked successfully" });
    } catch (err) { res.status(500).json({ error: err.message }); }
};

// E. DELETE DOCUMENT
exports.deleteDocument = async (req, res) => {
    try {
        const { docId } = req.params;
        const user = req.user;
        const docRes = await pool.query(`SELECT d.*, a.department FROM asset_documents d JOIN assets a ON d.asset_id = a.id WHERE d.id = $1`, [docId]);
        if (docRes.rows.length === 0) return res.status(404).json({ error: "Not found" });
        
        if (!(await checkPermission(user, docRes.rows[0].department))) return res.status(403).json({ error: "Access Denied" });

        await pool.query("DELETE FROM asset_documents WHERE id = $1", [docId]);
        
        // Optional: Check if file is orphaned before unlinking (simple version: just delete ref)
        res.json({ message: "Deleted" });
    } catch (err) { res.status(500).json({ error: err.message }); }
};

// F. DOWNLOAD
exports.downloadDocument = async (req, res) => {
    try {
        const result = await pool.query("SELECT * FROM asset_documents WHERE id = $1", [req.params.docId]);
        if (result.rows.length === 0) return res.status(404).json({ error: "File not found" });
        res.download(result.rows[0].file_path, result.rows[0].file_name);
    } catch (err) { res.status(500).json({ error: err.message }); }
};