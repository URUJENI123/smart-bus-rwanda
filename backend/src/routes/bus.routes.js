const express = require('express');
const router = express.Router();
const busController = require('../controllers/busController');
const { authenticate, authorize } = require('../middleware/auth');
const { busCreateValidator, busUpdateValidator, uuidParamValidator } = require('../middleware/validator');

router.get('/', authenticate, busController.getAll.bind(busController));
router.get('/my-bus', authenticate, authorize('driver'), busController.getMyBus.bind(busController));
router.get('/:id', authenticate, uuidParamValidator, busController.getById.bind(busController));
router.post('/', authenticate, authorize('admin'), busCreateValidator, busController.create.bind(busController));
router.put('/:id', authenticate, authorize('admin'), busUpdateValidator, busController.update.bind(busController));
router.delete('/:id', authenticate, authorize('admin'), uuidParamValidator, busController.delete.bind(busController));

module.exports = router;