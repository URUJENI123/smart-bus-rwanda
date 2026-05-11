const jwt = require('jsonwebtoken');

function authenticate(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const [scheme, token] = header.split(' ');

    if (scheme !== 'Bearer' || !token) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    const secret = process.env.JWT_SECRET || 'dev_secret';
    const decoded = jwt.verify(token, secret);

    req.user = decoded;
    return next();
  } catch {
    return res.status(401).json({ success: false, message: 'Invalid token' });
  }
}

// Usage: authorize('admin')
function authorize(role) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    // Allow admin to access everything if desired.
    if (req.user.role === 'admin') return next();

    if (req.user.role !== role) {
      return res.status(403).json({ success: false, message: 'Forbidden' });
    }

    return next();
  };
}

module.exports = { authenticate, authorize };

