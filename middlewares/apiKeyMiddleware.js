const { Device } = require('../models');

module.exports = async function requireApiKey(req, res, next) {
  try {
    const authHeader = req.headers['authorization'];
    const apiKeyHeader = req.headers['x-api-key'];

    let apiKey = apiKeyHeader;
    if (!apiKey && authHeader && authHeader.startsWith('Bearer ')) {
      apiKey = authHeader.slice(7).trim();
    }

    if (!apiKey) {
      return res.status(401).json({ status: false, message: 'API Key tidak ditemukan.' });
    }

    const device = await Device.findOne({ where: { apiKey } });
    if (!device) {
      return res.status(403).json({ status: false, message: 'API Key tidak valid.' });
    }

    req.device = device;
    return next();
  } catch (err) {
    console.error('[API Key Middleware] Error:', err.message);
    return res.status(500).json({ status: false, message: 'Server error validasi API Key.' });
  }
};
