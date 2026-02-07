const router = require('express').Router();
const authController = require('../controllers/authController');

// Debug check: If this logs "undefined", the controller file is broken
if (!authController.login) {
    console.error("❌ CRITICAL ERROR: authController.login is undefined. Check backend/controllers/authController.js");
}

router.post('/login', authController.login);

module.exports = router;