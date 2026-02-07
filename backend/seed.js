require('dotenv').config();
const axios = require('axios');

async function seedUsers() {
  // 1. READ FROM ENVIRONMENT
  const superPass = process.env.SUPERADMIN_PASS;
  const adminPass = process.env.ADMIN_PASS;

  // 2. SAFETY CHECK
  if (!superPass || !adminPass) {
    console.error("❌ SECURITY ERROR: Passwords not found in .env file.");
    console.error("👉 Please add SUPERADMIN_PASS and ADMIN_PASS to your backend/.env file.");
    process.exit(1);
  }

  const users = [
    {
      username: 'superadmin',
      password: superPass,
      full_name: 'System Owner (God Mode)',
      role: 'SuperAdmin',
      department: 'Headquarters'
    },
    {
      username: 'admin',
      password: adminPass,
      full_name: 'Plant Administrator',
      role: 'Admin',
      department: 'Management'
    }
  ];

  console.log("🚀 Starting Secure Seed...");

  for (const user of users) {
    try {
      await axios.post('http://localhost:5000/api/auth/register', user);
      console.log(`✅ Created: ${user.username} (Role: ${user.role})`);
    } catch (err) {
      if (err.response && err.response.data.error && err.response.data.error.includes("duplicate")) {
        console.log(`⚠️  Skipped: ${user.username} (Already exists)`);
      } else {
        console.error(`❌ Failed ${user.username}:`, err.message);
      }
    }
  }
}

seedUsers();