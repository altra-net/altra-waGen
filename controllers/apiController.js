const baileys = require('../services/baileysService');

exports.sendMessage = async (req, res) => {
  try {
    const { to, message } = req.body;
    if (!to || !message) {
      return res.status(400).json({
        status: false,
        message: 'Parameter "to" dan "message" wajib diisi.'
      });
    }
    const result = await baileys.sendTextMessage(req.device.sessionId, to, message);
    return res.json({
      status: true,
      message: 'Pesan terkirim',
      data: { id: result?.key?.id || null }
    });
  } catch (err) {
    return res.status(500).json({ status: false, message: err.message });
  }
};

exports.sendMedia = async (req, res) => {
  try {
    const { to, mediaUrl, base64, mimetype, filename, caption } = req.body;
    if (!to || (!mediaUrl && !base64)) {
      return res.status(400).json({
        status: false,
        message: 'Parameter "to" dan ("mediaUrl" atau "base64") wajib diisi.'
      });
    }
    const result = await baileys.sendMediaMessage(req.device.sessionId, to, {
      mediaUrl,
      base64,
      mimetype,
      filename,
      caption
    });
    return res.json({
      status: true,
      message: 'Media terkirim',
      data: { id: result?.key?.id || null }
    });
  } catch (err) {
    return res.status(500).json({ status: false, message: err.message });
  }
};

exports.deviceStatus = async (req, res) => {
  return res.json({
    status: true,
    data: {
      sessionId: req.device.sessionId,
      name: req.device.name,
      phoneNumber: req.device.phoneNumber,
      connection: req.device.status
    }
  });
};
