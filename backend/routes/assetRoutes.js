const router = require('express').Router();
const multer = require('multer');
const path = require('path');
const assetController = require('../controllers/assetController');
const authMiddleware = require('../middleware/authMiddleware');

// --- MULTER CONFIG ---
const storage = multer.diskStorage({
  destination: (req, file, cb) => { cb(null, 'uploads/'); },
  filename: (req, file, cb) => { cb(null, Date.now() + '-' + file.originalname); }
});
const upload = multer({ storage: storage });

// --- ROUTES ---

// Asset CRUD
router.get('/', authMiddleware, assetController.getAllAssets);
router.post('/', authMiddleware, assetController.createAsset);
router.delete('/:id', authMiddleware, assetController.deleteAsset);

// Batch Import (Preserved)
router.post('/batch', authMiddleware, assetController.importBatch);

// Documents - Standard
router.post('/:id/documents', [authMiddleware, upload.single('file')], assetController.uploadDocument);
router.get('/:id/documents', authMiddleware, assetController.getAssetDocuments);
router.get('/documents/:docId/download', authMiddleware, assetController.downloadDocument);
router.delete('/documents/:docId', authMiddleware, assetController.deleteDocument);

// Documents - LIBRARY (NEW)
router.get('/documents/library/all', authMiddleware, assetController.getGlobalDocuments);
router.post('/:id/documents/link', authMiddleware, assetController.linkExistingDocument);

// --- MAINTENANCE SCHEDULES (NEW) ---

// -> THIS WAS THE MISSING ROUTE FOR THE DASHBOARD ALARMS <-
router.get('/maintenance/all', authMiddleware, assetController.getAllMaintenance);

router.get('/:id/maintenance', authMiddleware, assetController.getMaintenance);
router.post('/:id/maintenance', authMiddleware, assetController.addMaintenance);
router.post('/maintenance/:scheduleId/perform', authMiddleware, assetController.performMaintenance);
router.delete('/maintenance/:itemId', authMiddleware, assetController.deleteMaintenance);

module.exports = router;