const express = require('express');
const router = express.Router();
const invController = require('../controllers/inventoryController');
const auth = require('../middleware/authMiddleware');

router.get('/', auth, invController.getAllParts);
router.post('/', auth, invController.addPart);
router.put('/:id/stock', auth, invController.updateStock);

module.exports = router;