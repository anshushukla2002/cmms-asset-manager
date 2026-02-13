const pool = require('../config/db');
const fs = require('fs');
const path = require('path');

// --- HELPER: Permission Checker ---
const checkPermission = async (user, assetDept) => {
    const globalAdmins = ['SuperAdmin', 'Unit Head', 'General Manager', 'Admin', 'Administrator'];
    if (globalAdmins.includes(user.role)) return true;

    try {
        const roleRes = await pool.query("SELECT level FROM roles WHERE role_name = $1", [user.role]);
        const level = roleRes.rows.length > 0 ? roleRes.rows[0].level : 3;
        
        if (level <= 2) return true; 
        if (level === 3) return user.department && user.department === assetDept;
    } catch (err) { console.error("Permission Check Error:", err); }
    return false;
};

// ================= ASSET MANAGEMENT =================

exports.getAllAssets = async (req, res) => {
    try {
        const result = await pool.query("SELECT * FROM assets ORDER BY id DESC LIMIT 2000"); 
        res.json(result.rows);
    } catch (err) { res.status(500).json({ error: err.message }); }
};

exports.createAsset = async (req, res) => {
    try {
        const { name, tag_number, serial_number, model, category, department, location, section, sub_section, specs } = req.body;
        const user = req.user;
        
        const userRes = await pool.query("SELECT perm_add_assets, role, department FROM users WHERE id = $1", [user.id]);
        const uData = userRes.rows[0];

        const isSuper = ['SuperAdmin', 'Admin'].includes(uData.role);
        const sameDept = uData.department === department;
        const hasPerm = uData.perm_add_assets === true || uData.perm_add_assets === 1;

        if (!isSuper && !sameDept && !hasPerm) {
             return res.status(403).json({ error: `Access Denied for Dept: ${department}` });
        }

        const newAsset = await pool.query(
            `INSERT INTO assets (name, tag_number, serial_number, model, category, department, location, section, sub_section, specs, created_by) 
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING *`,
            [name, tag_number, serial_number, model, category, department, location, section, sub_section, specs || {}, user.username]
        );
        res.json(newAsset.rows[0]);
    } catch (err) { res.status(500).json({ error: err.message }); }
};

exports.importBatch = async (req, res) => {
    const client = await pool.connect();
    try {
        const { assets } = req.body;
        const user = req.user;
        const userRes = await client.query("SELECT perm_import_assets, role, department FROM users WHERE id = $1", [user.id]);
        const uData = userRes.rows[0];
        
        let successCount = 0;
        let failCount = 0;
        let errors = [];
        const isSuper = ['SuperAdmin', 'Admin'].includes(uData.role);
        const canImportGlobal = uData.perm_import_assets === true || uData.perm_import_assets === 1;

        for (const [index, item] of assets.entries()) {
            const rowNum = index + 1;
            const dept = item.department || uData.department; 

            if (!item.name || !item.tag_number || !dept) {
                failCount++; errors.push(`Row ${rowNum}: Missing Data`); continue;
            }

            if (!isSuper && !canImportGlobal && uData.department !== dept) {
                failCount++; errors.push(`Row ${rowNum}: Access Denied for ${dept}`); continue;
            }

            try {
                await client.query(
                    `INSERT INTO assets (name, tag_number, serial_number, model, category, department, location, section, sub_section, specs, created_by) 
                     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
                    [item.name, item.tag_number, item.serial_number, item.model, item.category || 'General', dept, item.location, item.section, item.sub_section, item.specs || {}, user.username]
                );
                successCount++;
            } catch (e) {
                failCount++; errors.push(`Row ${rowNum}: ${e.message}`);
            }
        }
        res.json({ success: successCount, failed: failCount, errors: errors.slice(0, 20) });
    } catch (err) { res.status(500).json({ error: err.message }); } finally { client.release(); }
};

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

exports.uploadDocument = async (req, res) => {
    try {
        const { id } = req.params; 
        const { visibility, allowed_users } = req.body; 
        const user = req.user; 
        
        if(!req.file) return res.status(400).json({ error: "No File Received" });

        const assetRes = await pool.query("SELECT department FROM assets WHERE id = $1", [id]);
        if (assetRes.rows.length === 0) {
            fs.unlinkSync(req.file.path);
            return res.status(404).json({ error: "Asset not found" });
        }
        const assetDept = assetRes.rows[0].department;

        const userRes = await pool.query("SELECT perm_upload_docs, role, department FROM users WHERE id = $1", [user.id]);
        const uData = userRes.rows[0];

        const isSuper = ['SuperAdmin', 'Admin', 'Unit Head'].includes(uData.role);
        const hasUploadPerm = uData.perm_upload_docs === true || uData.perm_upload_docs === 1;
        const sameDept = uData.department === assetDept;

        if (!isSuper && !hasUploadPerm && !sameDept) {
            fs.unlinkSync(req.file.path); 
            return res.status(403).json({ error: `Access Denied: You need permission to upload to ${assetDept}.` });
        }
        
        const fileType = path.extname(req.file.originalname).substring(1).toLowerCase(); 
        
        let usersArray = [];
        if (visibility === 'CUSTOM' && allowed_users) {
            try { usersArray = JSON.parse(allowed_users); } catch (e) { usersArray = []; }
        }

        await pool.query(
            "INSERT INTO asset_documents (asset_id, file_name, file_path, file_type, uploaded_by, visibility, allowed_users) VALUES ($1, $2, $3, $4, $5, $6, $7)", 
            [id, req.file.originalname, req.file.path, fileType, user.id, visibility || 'ALL', usersArray]
        );
        
        res.json({ message: "Uploaded Successfully" });

    } catch (err) { 
        console.error("Upload Error:", err);
        if(req.file && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
        res.status(500).json({ error: err.message }); 
    }
};

exports.getAssetDocuments = async (req, res) => {
    try {
        const { id } = req.params;
        const requester = req.user;

        const result = await pool.query(`
            SELECT d.*, u.department as uploader_dept, u.full_name as uploader_name
            FROM asset_documents d
            LEFT JOIN users u ON d.uploaded_by::text = u.id::text
            WHERE d.asset_id = $1
            ORDER BY d.created_at DESC
        `, [id]);

        const safeDocs = result.rows.filter(doc => {
            if (requester.role === 'SuperAdmin') return true;
            if (doc.uploaded_by == requester.id) return true;
            if (doc.visibility === 'ADMIN') return ['Admin', 'Manager', 'Unit Head'].includes(requester.role);
            if (doc.visibility === 'DEPT') return requester.department === doc.uploader_dept;
            if (doc.visibility === 'CUSTOM') {
                return Array.isArray(doc.allowed_users) && doc.allowed_users.includes(Number(requester.id));
            }
            return true;
        });

        res.json(safeDocs);
    } catch (err) { 
        console.error("Get Docs Error:", err);
        res.status(500).json({ error: err.message }); 
    }
};

exports.getGlobalDocuments = async (req, res) => {
    try {
        const user = req.user;
        const globalAdmins = ['SuperAdmin', 'Unit Head', 'Admin'];
        let query = "";
        let params = [];

        if (globalAdmins.includes(user.role)) {
            query = `SELECT DISTINCT ON (file_path) id, file_name, file_type, uploaded_by, created_at FROM asset_documents ORDER BY file_path, id DESC LIMIT 500`;
        } else {
            query = `SELECT id, file_name, file_type, uploaded_by, created_at FROM asset_documents 
                     WHERE uploaded_by::text = $1 OR visibility = 'ALL' 
                     ORDER BY created_at DESC LIMIT 500`;
            params = [String(user.id)];
        }
        
        const result = await pool.query(query, params);
        res.json(result.rows);
    } catch (err) { 
        console.error("Library Error:", err);
        res.status(500).json({ error: err.message }); 
    }
};

exports.linkExistingDocument = async (req, res) => {
    try {
        const { id } = req.params; 
        const { source_doc_id } = req.body; 
        const user = req.user;
        
        const sourceRes = await pool.query("SELECT file_name, file_path, file_type FROM asset_documents WHERE id = $1", [source_doc_id]);
        if (sourceRes.rows.length === 0) return res.status(404).json({ error: "Document not found" });
        
        const { file_name, file_path, file_type } = sourceRes.rows[0];
        
        await pool.query("INSERT INTO asset_documents (asset_id, file_name, file_path, file_type, uploaded_by, visibility) VALUES ($1, $2, $3, $4, $5, 'ALL')", [id, file_name, file_path, file_type, user.id]);
        res.json({ message: "Linked successfully" });
    } catch (err) { res.status(500).json({ error: err.message }); }
};

exports.deleteDocument = async (req, res) => {
    try {
        const { docId } = req.params;
        const user = req.user;
        const docRes = await pool.query(`SELECT * FROM asset_documents WHERE id = $1`, [docId]);
        if (docRes.rows.length === 0) return res.status(404).json({ error: "Not found" });
        
        const isOwner = Number(docRes.rows[0].uploaded_by) === Number(user.id);
        const isAdmin = ['SuperAdmin', 'Admin'].includes(user.role);

        if (!isOwner && !isAdmin) return res.status(403).json({ error: "Access Denied" });
        
        await pool.query("DELETE FROM asset_documents WHERE id = $1", [docId]);
        res.json({ message: "Deleted" });
    } catch (err) { res.status(500).json({ error: err.message }); }
};

exports.downloadDocument = async (req, res) => {
    try {
        const result = await pool.query("SELECT * FROM asset_documents WHERE id = $1", [req.params.docId]);
        if (result.rows.length === 0) return res.status(404).json({ error: "File not found" });
        
        if (!fs.existsSync(result.rows[0].file_path)) {
             return res.status(404).json({ error: "File missing from server disk" });
        }
        res.download(result.rows[0].file_path, result.rows[0].file_name);
    } catch (err) { res.status(500).json({ error: err.message }); }
};

// ================= MAINTENANCE ALERTS =================

// --> NEW ROUTE HANDLER FOR DASHBOARD ALARMS (Level 1 Features)
exports.getAllMaintenance = async (req, res) => {
    try {
        const query = `
            SELECT m.*, a.name AS asset_name, a.tag_number 
            FROM maintenance_schedules m
            JOIN assets a ON m.asset_id = a.id
        `;
        const result = await pool.query(query);
        res.json(result.rows);
    } catch (error) {
        console.error("Error fetching global maintenance:", error);
        res.status(500).json({ error: "Server error fetching maintenance alarms." });
    }
};

// ================= MAINTENANCE (EXISTING) =================
exports.getMaintenance = async (req, res) => { 
    try { 
        const result = await pool.query("SELECT * FROM maintenance_schedules WHERE asset_id = $1 ORDER BY next_due_date ASC", [req.params.id]); 
        res.json(result.rows); 
    } catch (err) { res.status(500).json({ error: err.message }); } 
};

exports.addMaintenance = async (req, res) => { 
    try { 
        const { task_name, frequency_days, last_maintenance_date, parts_required, checklist } = req.body; 
        const { id } = req.params; 
        const user = req.user; 
        const userRes = await pool.query("SELECT perm_add_assets, role, department FROM users WHERE id = $1", [user.id]); 
        const uData = userRes.rows[0]; 
        const assetRes = await pool.query("SELECT department FROM assets WHERE id = $1", [id]); 
        
        if(assetRes.rows.length === 0) return res.status(404).json({error: "Asset not found"}); 
        
        const isSuper = ['SuperAdmin', 'Unit Head', 'Admin', 'Administrator'].includes(uData.role); 
        const hasPerm = uData.perm_add_assets; 
        const sameDept = uData.department === assetRes.rows[0].department; 
        
        if (!isSuper && (!hasPerm || !sameDept)) { 
            return res.status(403).json({ error: "Access Denied" }); 
        } 
        
        const lastDate = new Date(last_maintenance_date); 
        const nextDate = new Date(lastDate); 
        nextDate.setDate(lastDate.getDate() + parseInt(frequency_days)); 
        
        const newItem = await pool.query( 
            "INSERT INTO maintenance_schedules (asset_id, task_name, frequency_days, last_maintenance_date, next_due_date, parts_required, checklist) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *", 
            [id, task_name, frequency_days, last_maintenance_date, nextDate, parts_required, checklist || []] 
        ); 
        res.json(newItem.rows[0]); 
    } catch (err) { res.status(500).json({ error: err.message }); } 
};

exports.performMaintenance = async (req, res) => { 
    const client = await pool.connect(); 
    try { 
        const { scheduleId } = req.params; 
        const { remarks, parts_used, perform_date } = req.body; 
        const user = req.user; 
        await client.query('BEGIN'); 
        const schedRes = await client.query("SELECT * FROM maintenance_schedules WHERE id = $1", [scheduleId]); 
        if(schedRes.rows.length === 0) throw new Error("Schedule not found"); 
        const schedule = schedRes.rows[0]; 
        await client.query( `INSERT INTO maintenance_logs (schedule_id, asset_id, performed_by, performed_date, remarks, parts_used) VALUES ($1, $2, $3, $4, $5, $6)`, [schedule.id, schedule.asset_id, user.username, perform_date, remarks, parts_used] ); 
        const completedDate = new Date(perform_date); 
        const newDueDate = new Date(completedDate); 
        newDueDate.setDate(completedDate.getDate() + schedule.frequency_days); 
        await client.query( "UPDATE maintenance_schedules SET last_maintenance_date = $1, next_due_date = $2 WHERE id = $3", [perform_date, newDueDate, scheduleId] ); 
        await client.query('COMMIT'); 
        res.json({ message: "Maintenance Logged" }); 
    } catch (err) { 
        await client.query('ROLLBACK'); 
        res.status(500).json({ error: err.message }); 
    } finally { 
        client.release(); 
    } 
};

exports.deleteMaintenance = async (req, res) => { 
    try { 
        const { itemId } = req.params; 
        await pool.query("DELETE FROM maintenance_schedules WHERE id = $1", [itemId]); 
        res.json({ message: "Deleted" }); 
    } catch (err) { res.status(500).json({ error: err.message }); } 
};