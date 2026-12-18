const { randomBytes } = require('crypto');

function generateReference(prefix = 'BK') {
  const suffix = randomBytes(8).toString('hex').toUpperCase();
  return `${prefix}-${Date.now()}-${suffix}`;
}

function generateReferenceSync(prefix = 'BK') {
  // Fallback for non-booking uses
  const seq = global.__refSeq = (global.__refSeq || {})[prefix] ? global.__refSeq[prefix] + 1 : 1;
  (global.__refSeq || {})[prefix] = seq;
  return `${prefix}-${String(seq).padStart(4, '0')}`;
}

function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

function parsePagination(query) {
  let page = parseInt(query.page, 10) || 1;
  let limit = parseInt(query.limit, 10) || 20;
  if (page < 1) page = 1;
  if (limit < 1) limit = 1;
  if (limit > 100) limit = 100;
  const offset = (page - 1) * limit;
  return { page, limit, offset };
}

module.exports = { generateReference, asyncHandler, parsePagination };