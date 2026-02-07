const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

// 1. IMPORT ROUTES
// Ensure these files actually exist in your routes folder!
const authRoutes = require('./routes/authRoutes');
const assetRoutes = require('./routes/assetRoutes');
const userRoutes = require('./routes/userRoutes');
const roleRoutes = require('./routes/roleRoutes'); // <--- NEW: Import this

const app = express();

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));

// Debug Logger
app.use((req, res, next) => {
  console.log(`[Request] ${req.method} ${req.url}`);
  next();
});

// 2. MOUNT ROUTES
app.use('/api/auth', authRoutes);
app.use('/api/assets', assetRoutes);
app.use('/api/users', userRoutes);
app.use('/api/roles', roleRoutes); // <--- NEW: Enable the Role System

// Global Error Handler
app.use((err, req, res, next) => {
  console.error("🔥 SERVER ERROR:", err.stack);
  res.status(500).json({ error: "Internal Server Error", details: err.message });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`   - Auth, Assets, Users, and Roles systems active.`);
});