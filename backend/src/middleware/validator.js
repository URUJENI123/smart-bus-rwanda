// Backward-compatible adapter for older imports.
// Some routes expect these named exports from '../middleware/validator'.
// The actual definitions live in './validation'.

const v = require('./validation');

module.exports = {
  // used by auth.routes.js
  registerValidator: v.registerValidator,
  loginValidator: v.loginValidator,

  // also re-export the rest for other routes if needed
  validate: v.validate,
  busCreateValidator: v.busCreateValidator,
  busUpdateValidator: v.busUpdateValidator,
  routeCreateValidator: v.routeCreateValidator,
  locationUpdateValidator: v.locationUpdateValidator,
  uuidParamValidator: v.uuidParamValidator,
  busIdParamValidator: v.busIdParamValidator,
};


