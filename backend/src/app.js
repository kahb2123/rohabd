const express = require('express');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const path = require('path');
require('dotenv').config();

const { notFound, errorHandler } = require('./middleware/error');

const app = express();

app.use(cors({ origin: process.env.CLIENT_URL || '*' }));
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

app.use('/api', rateLimit({ windowMs: 60 * 1000, max: 300 }));

// Routes
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/services', require('./routes/serviceRoutes'));
app.use('/api/bookings', require('./routes/bookingRoutes'));
app.use('/api/quotations', require('./routes/quotationRoutes'));
app.use('/api/events', require('./routes/eventRoutes'));
app.use('/api/customers', require('./routes/customerRoutes'));
app.use('/api/inventory', require('./routes/inventoryRoutes'));
app.use('/api/staff', require('./routes/staffSelfRoutes'));
app.use('/api/staff', require('./routes/assignmentRoutes'));
app.use('/api/staff', require('./routes/staffRoutes'));
app.use('/api/vehicles', require('./routes/vehicleRoutes'));
app.use('/api/progress', require('./routes/progressRoutes'));
app.use('/api/packages', require('./routes/packageRoutes'));
app.use('/api/payments', require('./routes/paymentRoutes'));
app.use('/api/expenses', require('./routes/expenseRoutes'));
app.use('/api/reports', require('./routes/reportRoutes'));
app.use('/api/gallery', require('./routes/galleryRoutes'));
app.use('/api/notifications', require('./routes/notificationRoutes'));
app.use('/api/settings', require('./routes/settingsRoutes'));
app.use('/api/users', require('./routes/userRoutes'));
app.use('/api/contact', require('./routes/contactRoutes'));
app.use('/api/reviews', require('./routes/reviewRoutes'));
app.use('/api/faqs', require('./routes/faqRoutes'));
app.use('/api/dashboard', require('./routes/dashboardRoutes'));
app.use('/api/bom', require('./routes/bomRoutes'));

app.get('/api/health', (req, res) => res.json({ success: true, message: 'API healthy' }));

app.use(notFound);
app.use(errorHandler);

module.exports = app;