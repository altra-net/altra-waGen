const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Device = sequelize.define(
  'Device',
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    sessionId: { type: DataTypes.STRING(100), unique: true, allowNull: false },
    name: { type: DataTypes.STRING(150), allowNull: false },
    phoneNumber: { type: DataTypes.STRING(30), allowNull: true },
    apiKey: { type: DataTypes.STRING(191), unique: true, allowNull: false },
    webhookUrl: { type: DataTypes.STRING(500), allowNull: true },
    status: {
      type: DataTypes.ENUM('disconnected', 'connecting', 'connected'),
      defaultValue: 'disconnected'
    }
  },
  {
    tableName: 'devices'
  }
);

module.exports = Device;
