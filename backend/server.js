const express = require('express');
const cors = require('cors');
const helmet = require('helmet'); // 🛡️ Security Headers
const rateLimit = require('express-rate-limit'); // 🛡️ Brute-force Protection
const https = require('https'); // 🔒 SSL/HTTPS
const fs = require('fs');
const path = require('path');
require('dotenv').config();

// Route Imports
const authRoutes = require('./routes/authRoutes');
const assetRoutes = require('./routes/assetRoutes');
const roleRoutes = require('./routes/roleRoutes');
const userRoutes = require('./routes/userRoutes');
const permitRoutes = require('./routes/permitRoutes'); 

const app = express();

// ============================================
// 1. SECURITY LAYERS
// ============================================

// A. Helmet: Hides sensitive server info
app.use(helmet());

// B. Rate Limiter: Max 300 requests per 15 mins per IP
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, 
  max: 300, 
  message: { error: "Too many requests, please try again later." }
});
app.use(limiter);

// C. CORS: Allow requests from the Frontend
// We allow '*' here to support both 'MSI' and '192.168.4.174'
app.use(cors({
    origin: '*', 
    credentials: true
}));

app.use(express.json({ limit: '50mb' }));

// Debug Logger
app.use((req, res, next) => {
  console.log(`[Request] ${req.method} ${req.url}`);
  next();
});

// ============================================
// 2. ROUTES
// ============================================
app.use('/api/auth', authRoutes);
app.use('/api/assets', assetRoutes);
app.use('/api/roles', roleRoutes);
app.use('/api/users', userRoutes);
app.use('/api/permits', permitRoutes);

// Global Error Handler
app.use((err, req, res, next) => {
  console.error("🔥 SERVER ERROR:", err.stack);
  res.status(500).json({ error: "Internal Server Error", details: err.message });
});

// ============================================
// 3. START SECURE SERVER
// ============================================
const PORT = process.env.PORT || 5000;

try {
    // Load SSL Certificates
    // Ensure 'key.pem' and 'cert.pem' exist in the backend folder
    const keyPath = path.join(__dirname, 'key.pem');
    const certPath = path.join(__dirname, 'cert.pem');

    if (!fs.existsSync(keyPath) || !fs.existsSync(certPath)) {
        throw new Error("Missing SSL Certificates (key.pem or cert.pem)");
    }

    const credentials = {
        key: fs.readFileSync(keyPath, 'utf8'),
        cert: fs.readFileSync(certPath, 'utf8')
    };

    // Create HTTPS Server
    const httpsServer = https.createServer(credentials, app);

    httpsServer.listen(PORT, '0.0.0.0', () => {
        console.log(`🔒 SECURE HTTPS Server running on port ${PORT}`);
        console.log(`📡 Access via: https://192.168.4.174:${PORT}`);
    });

} catch (err) {
    console.error("❌ CRITICAL ERROR:", err.message);
    console.error("   Solution: Generate 'key.pem' and 'cert.pem' using OpenSSL and put them in the backend folder.");
    process.exit(1);
}