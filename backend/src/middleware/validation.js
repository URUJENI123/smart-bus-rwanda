const { body, param, query, validationResult } = require('express-validator');

// ─── Run validations and return errors ────────────────────────────────────────
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: errors.array().map((e) => ({ field: e.path, message: e.msg }))
    });
  }
  next();
};

// ─── Auth validators ──────────────────────────────────────────────────────────
const registerValidator = [
  body('name').trim().notEmpty().withMessage('Name is required').isLength({ min: 2, max: 100 }).withMessage('Name must be 2–100 characters'),
  body('email').trim().notEmpty().withMessage('Email is required').isEmail().withMessage('Invalid email format').normalizeEmail(),
  body('password').notEmpty().withMessage('Password is required').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  body('role').optional().isIn(['user', 'driver', 'admin']).withMessage('Invalid role'),
  body('phone')
    .optional()
    .trim()
    // Accept Rwanda mobile numbers in international format, e.g. +250788000001
    // isMobilePhone() can reject valid local patterns depending on locale.
    .matches(/^\+250\d{9}$/).withMessage('Invalid phone number. Use format +250XXXXXXXXX'),
  validate
];

const loginValidator = [
  body('email').trim().notEmpty().withMessage('Email is required').isEmail().withMessage('Invalid email'),
  body('password').notEmpty().withMessage('Password is required'),
  validate
];

// ─── Bus validators ───────────────────────────────────────────────────────────
const busCreateValidator = [
  body('plate_number').trim().notEmpty().withMessage('Plate number is required').isLength({ min: 3, max: 20 }).withMessage('Plate number must be 3–20 characters').toUpperCase(),
  body('capacity').optional().isInt({ min: 1, max: 200 }).withMessage('Capacity must be between 1 and 200'),
  body('driver_id').optional().isUUID().withMessage('driver_id must be a valid UUID'),
  body('route_id').optional().isUUID().withMessage('route_id must be a valid UUID'),
  validate
];

const busUpdateValidator = [
  param('id').isUUID().withMessage('Bus ID must be a valid UUID'),
  body('capacity').optional().isInt({ min: 1, max: 200 }).withMessage('Capacity must be between 1 and 200'),
  body('driver_id').optional().isUUID().withMessage('driver_id must be a valid UUID'),
  body('route_id').optional().isUUID().withMessage('route_id must be a valid UUID'),
  body('status').optional().isIn(['idle', 'on_trip', 'offline']).withMessage('Invalid status'),
  body('is_active').optional().isBoolean().withMessage('is_active must be boolean'),
  validate
];

// ─── Route validators ─────────────────────────────────────────────────────────
const routeCreateValidator = [
  body('name').trim().notEmpty().withMessage('Route name is required').isLength({ min: 2, max: 100 }),
  body('origin').trim().notEmpty().withMessage('Origin is required').isLength({ min: 2, max: 150 }),
  body('destination').trim().notEmpty().withMessage('Destination is required').isLength({ min: 2, max: 150 }),
  body('fare').optional().isFloat({ min: 0 }).withMessage('Fare must be a positive number'),
  body('stops').optional().isArray().withMessage('Stops must be an array'),
  validate
];

// ─── Location validators ──────────────────────────────────────────────────────
const locationUpdateValidator = [
  body('latitude').notEmpty().withMessage('Latitude is required').isFloat({ min: -90, max: 90 }).withMessage('Invalid latitude'),
  body('longitude').notEmpty().withMessage('Longitude is required').isFloat({ min: -180, max: 180 }).withMessage('Invalid longitude'),
  body('speed').optional().isFloat({ min: 0 }).withMessage('Speed must be non-negative'),
  body('heading').optional().isFloat({ min: 0, max: 360 }).withMessage('Heading must be 0–360'),
  validate
];

const uuidParamValidator = [
  param('id').isUUID().withMessage('ID must be a valid UUID'),
  validate
];

const busIdParamValidator = [
  param('busId').isUUID().withMessage('busId must be a valid UUID'),
  validate
];

module.exports = {
  validate,
  registerValidator,
  loginValidator,
  busCreateValidator,
  busUpdateValidator,
  routeCreateValidator,
  locationUpdateValidator,
  uuidParamValidator,
  busIdParamValidator
};