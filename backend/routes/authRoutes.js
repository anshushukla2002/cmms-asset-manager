const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const authMiddleware = require('../middleware/authMiddleware');

// Debug check: If this logs "undefined", the controller file is broken
if (!authController.login) {
    console.error("❌ CRITICAL ERROR: authController.login is undefined. Check backend/controllers/authController.js");
}

router.post('/login', authController.login);
router.get('/me', authMiddleware, authController.getMe);

module.exports = router;