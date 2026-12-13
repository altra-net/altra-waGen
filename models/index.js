const sequelize = require('../config/database');
const User = require('./User');
const Device = require('./Device');
const MessageLog = require('./MessageLog');
const bcrypt = require('bcryptjs');

User.hasMany(Device, { foreignKey: 'userId', onDelete: 'CASCADE' });
Device.belongsTo(User, { foreignKey: 'userId' });

async function initDatabase() {
  try {
    await sequelize.authenticate();
    console.log('[DB] Berhasil terhubung ke MySQL/MariaDB.');

    await sequelize.sync();

    const adminUsername = process.env.ADMIN_USERNAME || 'admin';
    const adminPassword = process.env.ADMIN_PASSWORD || 'admin123';

    const existingAdmin = await User.findOne({ where: { username: adminUsername } });
    if (!existingAdmin) {
      const hashedPassword = await bcrypt.hash(adminPassword, 10);
      await User.create({
        username: adminUsername,
        password: hashedPassword,
        role: 'admin'
      });
      console.log(`[DB] Akun admin default dibuat -> ${adminUsername} / ${adminPassword}`);
    }
  } catch (err) {
    console.error('[DB] Gagal koneksi ke MySQL/MariaDB:', err.message);
    process.exit(1);
  }
}

module.exports = { sequelize, User, Device, MessageLog, initDatabase };
