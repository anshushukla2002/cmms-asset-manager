const router = require('express').Router();
const userController = require('../controllers/userController');
const authMiddleware = require('../middleware/authMiddleware');

router.get('/', authMiddleware, userController.getAllUsers);
router.post('/', authMiddleware, userController.createUser);
router.delete('/:id', authMiddleware, userController.deleteUser);
router.put('/:id/status', authMiddleware, userController.toggleUserStatus);
router.put('/:id/permissions', authMiddleware, userController.updatePermissions); // <--- ADDED

module.exports = router;