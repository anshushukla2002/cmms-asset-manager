const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const authMiddleware = require('../middleware/authMiddleware');

// 1. GET ALL USERS
router.get('/', authMiddleware, userController.getAllUsers);

// 2. CREATE USER
router.post('/', authMiddleware, userController.createUser);

// 3. BATCH UPDATE PERMISSIONS (This was missing causing the 404)
router.put('/batch-permissions', authMiddleware, userController.updateBatchPermissions);

// 4. TOGGLE USER STATUS (Activate/Deactivate)
router.put('/:id/status', authMiddleware, userController.toggleUserStatus);

// 5. UPDATE SINGLE USER (Edit Profile)
router.put('/:id', authMiddleware, userController.updateUser);

// 6. DELETE USER
router.delete('/:id', authMiddleware, userController.deleteUser);

// 7. GET ROLES (Optional, if you used it in dropdowns)
// router.get('/roles', authMiddleware, userController.getRoles); 

module.exports = router;