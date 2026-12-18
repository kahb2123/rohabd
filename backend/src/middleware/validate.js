function validate(schema) {
  // schema: object of field -> validator function returning error string or null
  return (req, res, next) => {
    const errors = {};
    for (const [field, fn] of Object.entries(schema)) {
      const value = req.body[field];
      const err = fn(value, req.body);
      if (err) errors[field] = err;
    }
    if (Object.keys(errors).length) {
      return res.status(400).json({ success: false, message: 'Validation failed', details: errors });
    }
    next();
  };
}

const required = (name) => (v) => (v === undefined || v === null || v === '') ? `${name} is required` : null;
const isEmail = (v) => (v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) ? 'Invalid email' : null;
const isPhone = (v) => (v && !/^[+0-9()\-\s]{6,20}$/.test(v)) ? 'Invalid phone number' : null;
const isDate = (v) => (v && isNaN(Date.parse(v))) ? 'Invalid date' : null;
const isNumber = (v) => (v !== undefined && v !== '' && isNaN(Number(v))) ? 'Must be a number' : null;

module.exports = { validate, required, isEmail, isPhone, isDate, isNumber };