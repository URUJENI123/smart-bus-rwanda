const express = require('express');
const router = express.Router();
const routeController = require('../controllers/routeController');
const { authenticate, authorize } = require('../middleware/auth');
const { routeCreateValidator, uuidParamValidator } = require('../middleware/validator');

router.get('/', authenticate, routeController.getAll.bind(routeController));
router.get('/:id', authenticate, uuidParamValidator, routeController.getById.bind(routeController));
router.get('/:id/buses', authenticate, uuidParamValidator, routeController.getBusesByRoute.bind(routeController));
router.post('/', authenticate, authorize('admin'), routeCreateValidator, routeController.create.bind(routeController));
router.put('/:id', authenticate, authorize('admin'), uuidParamValidator, routeController.update.bind(routeController));
router.delete('/:id', authenticate, authorize('admin'), uuidParamValidator, routeController.delete.bind(routeController));

module.exports = router;