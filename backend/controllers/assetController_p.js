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

// 3. BATCH IMPORT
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

            if (!item.name || !item.tag_number || !dept) {
                failCount++;
                errors.push(`Row ${rowNum}: Missing Name, Tag, or Dept.`);
                continue;
            }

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
                let errMsg = e.code === '23505' ? `Duplicate Tag '${item.tag_number}'` : `DB Error: ${e.message}`;
                errors.push(`Row ${rowNum}: ${errMsg}`);
            }
        }
        res.json({ message: `Success: ${successCount}, Failed: ${failCount}`, errors: errors.slice(0, 10) });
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

// B. GET DOCUMENTS FOR AN ASSET (STRICT MODE + LOGGING)
exports.getAssetDocuments = async (req, res) => {
    try {
        const { id } = req.params;
        console.log(`[DEBUG] Fetching docs for Asset ID: ${id}`); // <--- CHECK YOUR TERMINAL FOR THIS

        const result = await pool.query("SELECT * FROM asset_documents WHERE asset_id = $1 ORDER BY id DESC", [id]);
        
        console.log(`[DEBUG] Found ${result.rows.length} docs for Asset ${id}`);
        res.json(result.rows);
    } catch (err) { 
        console.error(err);
        res.status(500).json({ error: err.message }); 
    }
};

// C. GET LIBRARY (SECURE VERSION)
exports.getGlobalDocuments = async (req, res) => {
    try {
        const user = req.user;
        const globalAdmins = ['SuperAdmin', 'Unit Head', 'General Manager', 'Admin', 'Administrator'];
        let query = "";
        let params = [];

        if (globalAdmins.includes(user.role)) {
            query = `
                SELECT DISTINCT ON (file_path) id, file_name, file_type, uploaded_by, created_at 
                FROM asset_documents 
                ORDER BY file_path, id DESC 
                LIMIT 500`;
        } else {
            query = `
                SELECT DISTINCT ON (d.file_path) d.id, d.file_name, d.file_type, d.uploaded_by, d.created_at 
                FROM asset_documents d
                JOIN assets a ON d.asset_id = a.id
                WHERE a.department = $1
                ORDER BY d.file_path, d.id DESC 
                LIMIT 500`;
            params = [user.department];
        }

        const result = await pool.query(query, params);
        res.json(result.rows);
    } catch (err) { 
        console.error("Library Error:", err);
        res.status(500).json({ error: err.message }); 
    }
};

// D. LINK EXISTING DOCUMENT
exports.linkExistingDocument = async (req, res) => {
    try {
        const { id } = req.params; // Target Asset
        const { source_doc_id } = req.body; // File to copy
        const user = req.user;

        // Check Permissions on Target Asset
        const assetRes = await pool.query("SELECT department FROM assets WHERE id = $1", [id]);
        if (assetRes.rows.length === 0) return res.status(404).json({ error: "Target Asset not found" });
        if (!(await checkPermission(user, assetRes.rows[0].department))) return res.status(403).json({ error: "Access Denied" });

        // Get Source File Info
        const sourceRes = await pool.query("SELECT file_name, file_path, file_type FROM asset_documents WHERE id = $1", [source_doc_id]);
        if (sourceRes.rows.length === 0) return res.status(404).json({ error: "Source document not found" });
        
        const { file_name, file_path, file_type } = sourceRes.rows[0];

        // Create Link
        await pool.query(
            "INSERT INTO asset_documents (asset_id, file_name, file_path, file_type, uploaded_by) VALUES ($1, $2, $3, $4, $5)", 
            [id, file_name, file_path, file_type, user.username]
        );

        res.json({ message: "Linked successfully" });
    } catch (err) { res.status(500).json({ error: err.message }); }
};

// E. SMART DELETE
exports.deleteDocument = async (req, res) => {
    try {
        const { docId } = req.params;
        const user = req.user;

        const docRes = await pool.query(`SELECT d.*, a.department FROM asset_documents d JOIN assets a ON d.asset_id = a.id WHERE d.id = $1`, [docId]);
        if (docRes.rows.length === 0) return res.status(404).json({ error: "Not found" });
        const doc = docRes.rows[0];

        if (!(await checkPermission(user, doc.department))) return res.status(403).json({ error: "Access Denied" });

        // 1. Delete Link
        await pool.query("DELETE FROM asset_documents WHERE id = $1", [docId]);

        // 2. Check if anyone else uses the file
        const usageCheck = await pool.query("SELECT id FROM asset_documents WHERE file_path = $1", [doc.file_path]);
        
        if (usageCheck.rows.length === 0 && fs.existsSync(doc.file_path)) {
            fs.unlinkSync(doc.file_path);
        }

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