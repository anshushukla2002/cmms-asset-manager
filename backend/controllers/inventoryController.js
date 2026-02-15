const pool = require('../config/db');

exports.getAllParts = async (req, res) => {
    try {
        const result = await pool.query("SELECT * FROM inventory ORDER BY part_name ASC");
        res.json(result.rows);
    } catch (err) { res.status(500).json({ error: err.message }); }
};

exports.addPart = async (req, res) => {
    try {
        const { part_name, part_number, category, quantity_in_stock, min_stock_level, unit_cost, location } = req.body;
        const result = await pool.query(
            `INSERT INTO inventory (part_name, part_number, category, quantity_in_stock, min_stock_level, unit_cost, location) 
             VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
            [part_name, part_number, category, quantity_in_stock, min_stock_level, unit_cost, location]
        );
        res.json(result.rows[0]);
    } catch (err) { res.status(500).json({ error: err.message }); }
};

exports.updateStock = async (req, res) => {
    try {
        const { id } = req.params;
        const { adjustment } = req.body; // Positive to add, negative to subtract
        await pool.query("UPDATE inventory SET quantity_in_stock = quantity_in_stock + $1 WHERE id = $2", [adjustment, id]);
        res.json({ message: "Stock updated" });
    } catch (err) { res.status(500).json({ error: err.message }); }
};