const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const { authenticate, authorize } = require('../middleware/auth');
const { uuidParamValidator } = require('../middleware/validator');

// All admin routes require authentication + admin role
router.use(authenticate, authorize('admin'));

router.get('/dashboard', adminController.getDashboard.bind(adminController));
router.get('/users', adminController.getAllUsers.bind(adminController));
router.put('/users/:id', uuidParamValidator, adminController.updateUser.bind(adminController));
router.delete('/users/:id', uuidParamValidator, adminController.deactivateUser.bind(adminController));
router.get('/trips', adminController.getAllTrips.bind(adminController));
router.get('/live', adminController.getLiveSnapshot.bind(adminController));

module.exports = router;