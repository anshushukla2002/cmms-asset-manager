const jwt = require('jsonwebtoken');
const SECRET_KEY = process.env.JWT_SECRET || "cmms_pro_secure_key_2026";

module.exports = (req, res, next) => {
    // 1. Get Token from Header
    const token = req.header('Authorization')?.replace('Bearer ', '');

    // 2. Check if token exists
    if (!token) {
        return res.status(401).json({ error: "Access Denied. No token provided." });
    }

    try {
        // 3. Verify Token
        const verified = jwt.verify(token, SECRET_KEY);
        req.user = verified;
        next(); // <--- CRITICAL: Passes control to the next function (Asset Controller)
    } catch (err) {
        // 4. If invalid, STOP and reply (Don't hang!)
        return res.status(400).json({ error: "Invalid Token" });
    }
};