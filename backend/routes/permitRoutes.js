const router = require('express').Router();
const permitController = require('../controllers/permitController');
const authMiddleware = require('../middleware/authMiddleware');

// Matches frontend: axios.post('http://.../api/permits')
router.post('/', authMiddleware, permitController.createPermit);

// Matches dashboard: axios.get('http://.../api/permits/all')
router.get('/all', authMiddleware, permitController.getAllPermits);

// Matches side panel
router.get('/asset/:assetId', authMiddleware, permitController.getAssetPermits);

router.put('/:id/close', authMiddleware, permitController.closePermit);
router.put('/status/:id', authMiddleware, permitController.updateStatus);

module.exports = router;