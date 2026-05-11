const express = require('express');
const router = express.Router();
const locationController = require('../controllers/locationController');
const { authenticate, authorize } = require('../middleware/auth');
const { locationUpdateValidator, busIdParamValidator } = require('../middleware/validator');
const { locationLimiter } = require('../middleware/rateLimiter');

// Driver endpoints
router.post('/update', authenticate, authorize('driver'), locationLimiter, locationUpdateValidator, locationController.updateLocation.bind(locationController));
router.post('/trip/start', authenticate, authorize('driver'), locationController.startTrip.bind(locationController));
router.post('/trip/end', authenticate, authorize('driver'), locationController.endTrip.bind(locationController));

// Authenticated user endpoints
router.get('/active', authenticate, locationController.getAllActiveLocations.bind(locationController));
router.get('/:busId/latest', authenticate, busIdParamValidator, locationController.getLatestLocation.bind(locationController));
router.get('/:busId/history', authenticate, busIdParamValidator, locationController.getLocationHistory.bind(locationController));
router.get('/:busId/eta', authenticate, busIdParamValidator, locationController.getETA.bind(locationController));

module.exports = router;