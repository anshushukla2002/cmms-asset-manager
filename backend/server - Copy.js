const express = require('express');
const cors = require('cors');
const pool = require('./config/db');
require('dotenv').config();

// Route Imports
const authRoutes = require('./routes/authRoutes');
const assetRoutes = require('./routes/assetRoutes');
const roleRoutes = require('./routes/roleRoutes');
const userRoutes = require('./routes/userRoutes');     // <--- ESSENTIAL
const permitRoutes = require('./routes/permitRoutes'); 

const app = express();

app.use(cors({
    origin: '*', 
    credentials: true
}));
app.use(express.json());

// Register Routes
app.use('/api/auth', authRoutes);
app.use('/api/assets', assetRoutes);
app.use('/api/roles', roleRoutes);
app.use('/api/users', userRoutes);     // <--- ESSENTIAL
app.use('/api/permits', permitRoutes);

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});