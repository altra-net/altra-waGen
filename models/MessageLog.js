const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const MessageLog = sequelize.define(
  'MessageLog',
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    sessionId: { type: DataTypes.STRING(100), allowNull: false },
    direction: { type: DataTypes.ENUM('inbound', 'outbound'), allowNull: false },
    remoteJid: { type: DataTypes.STRING(100), allowNull: false },
    messageType: { type: DataTypes.STRING(50), defaultValue: 'text' },
    content: { type: DataTypes.TEXT('medium'), allowNull: true },
    status: { type: DataTypes.ENUM('success', 'failed'), defaultValue: 'success' },
    errorMessage: { type: DataTypes.TEXT, allowNull: true }
  },
  {
    tableName: 'message_logs',
    indexes: [{ fields: ['sessionId'] }, { fields: ['createdAt'] }]
  }
);

module.exports = MessageLog;
