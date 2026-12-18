const jwt = require('jsonwebtoken');
const { ApiError } = require('../utils/ApiError');
const { getUserPermissions } = require('../services/audit');

function signToken(user) {
  return jwt.sign(
    { id: user.id, role_id: user.role_id, role_name: user.role_name, staff_id: user.staff_id },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

async function authenticate(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return next(new ApiError(401, 'Authentication required'));
  }
  const token = header.slice(7);
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.user = payload;
    req.user.permissions = await getUserPermissions(payload.id);
    next();
  } catch (e) {
    return next(new ApiError(401, 'Invalid or expired token'));
  }
}

function requirePermission(permission) {
  return (req, res, next) => {
    if (!req.user) return next(new ApiError(401, 'Authentication required'));
    if (req.user.role_name === 'Super Administrator') return next();
    if (req.user.permissions && req.user.permissions.includes(permission)) return next();
    return next(new ApiError(403, 'You do not have permission to perform this action'));
  };
}

function requireAnyPermission(perms) {
  return (req, res, next) => {
    if (!req.user) return next(new ApiError(401, 'Authentication required'));
    if (req.user.role_name === 'Super Administrator') return next();
    if (req.user.permissions && req.user.permissions.some((p) => perms.includes(p))) return next();
    return next(new ApiError(403, 'You do not have permission to perform this action'));
  };
}

module.exports = { signToken, authenticate, requirePermission, requireAnyPermission };