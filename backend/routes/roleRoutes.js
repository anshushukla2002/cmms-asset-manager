const router = require('express').Router();
const roleController = require('../controllers/roleController');
const authMiddleware = require('../middleware/authMiddleware'); // Import Security

router.get('/', authMiddleware, roleController.getRoles);
router.post('/', authMiddleware, roleController.createRole);
router.put('/:id', authMiddleware, roleController.updateRole);
router.delete('/:id', authMiddleware, roleController.deleteRole);

module.exports = router;