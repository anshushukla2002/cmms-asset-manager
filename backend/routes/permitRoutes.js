const router = require('express').Router();
const permitController = require('../controllers/permitController');
const authMiddleware = require('../middleware/authMiddleware');

router.post('/', authMiddleware, permitController.createPermit);
router.get('/all', authMiddleware, permitController.getAllPermits);
router.get('/asset/:assetId', authMiddleware, permitController.getAssetPermits);

// Route for Single Permit (Critical)
router.get('/:id', authMiddleware, permitController.getPermitById);

router.put('/status/:id', authMiddleware, permitController.updateStatus);
router.put('/:id/close', authMiddleware, permitController.closePermit);

router.delete('/:id', authMiddleware, (req, res, next) => {
    if (req.user.role !== 'SuperAdmin') {
        return res.status(403).json({ error: "Access Denied: SuperAdmin Only" });
    }
    next();
}, permitController.deletePermit);

module.exports = router;