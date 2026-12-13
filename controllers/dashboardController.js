const { v4: uuidv4 } = require('uuid');
const crypto = require('crypto');
const { Device, MessageLog } = require('../models');
const baileys = require('../services/baileysService');

function generateApiKey() {
  return 'awg_' + crypto.randomBytes(24).toString('hex');
}

exports.index = async (req, res) => {
  try {
    const devices = await Device.findAll({ order: [['createdAt', 'DESC']] });
    const logs = await MessageLog.findAll({ order: [['createdAt', 'DESC']], limit: 50 });

    const stats = {
      totalDevices: devices.length,
      activeDevices: devices.filter((d) => d.status === 'connected').length,
      totalMessages: await MessageLog.count()
    };

    res.render('dashboard', {
      username: req.session.username,
      devices,
      logs,
      stats,
      baseUrl: `${req.protocol}://${req.get('host')}`
    });
  } catch (err) {
    console.error('[Dashboard] Render error:', err.message);
    res.status(500).send('Terjadi kesalahan saat memuat dashboard.');
  }
};

exports.createDevice = async (req, res) => {
  try {
    const { name, webhookUrl } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ status: false, message: 'Nama device wajib diisi.' });
    }

    const sessionId = 'dev_' + uuidv4().split('-')[0];
    const device = await Device.create({
      sessionId,
      name: name.trim(),
      webhookUrl: webhookUrl ? webhookUrl.trim() : null,
      apiKey: generateApiKey(),
      userId: req.session.userId
    });
    return res.json({ status: true, device });
  } catch (err) {
    return res.status(500).json({ status: false, message: err.message });
  }
};

exports.connectDevice = async (req, res) => {
  try {
    const { sessionId } = req.params;
    const device = await Device.findOne({ where: { sessionId } });
    if (!device) {
      return res.status(404).json({ status: false, message: 'Device tidak ditemukan.' });
    }

    const { usePairingCode, phoneNumber } = req.body || {};
    baileys.startSession(sessionId, Boolean(usePairingCode), phoneNumber);
    return res.json({ status: true, message: 'Memulai koneksi...' });
  } catch (err) {
    return res.status(500).json({ status: false, message: err.message });
  }
};

exports.disconnectDevice = async (req, res) => {
  try {
    const { sessionId } = req.params;
    await baileys.stopSession(sessionId, true);
    return res.json({ status: true, message: 'Device terputus & sesi dihapus.' });
  } catch (err) {
    return res.status(500).json({ status: false, message: err.message });
  }
};

exports.deleteDevice = async (req, res) => {
  try {
    const { sessionId } = req.params;
    await baileys.stopSession(sessionId, true);
    await Device.destroy({ where: { sessionId } });
    return res.json({ status: true, message: 'Device dihapus.' });
  } catch (err) {
    return res.status(500).json({ status: false, message: err.message });
  }
};

exports.regenerateKey = async (req, res) => {
  try {
    const { sessionId } = req.params;
    const newKey = generateApiKey();
    const [updated] = await Device.update({ apiKey: newKey }, { where: { sessionId } });
    if (!updated) {
      return res.status(404).json({ status: false, message: 'Device tidak ditemukan.' });
    }
    return res.json({ status: true, apiKey: newKey });
  } catch (err) {
    return res.status(500).json({ status: false, message: err.message });
  }
};

exports.updateWebhook = async (req, res) => {
  try {
    const { sessionId } = req.params;
    const { webhookUrl } = req.body;
    const [updated] = await Device.update(
      { webhookUrl: webhookUrl ? webhookUrl.trim() : null },
      { where: { sessionId } }
    );
    if (!updated) {
      return res.status(404).json({ status: false, message: 'Device tidak ditemukan.' });
    }
    return res.json({ status: true, message: 'Webhook diperbarui.' });
  } catch (err) {
    return res.status(500).json({ status: false, message: err.message });
  }
};

exports.testSend = async (req, res) => {
  try {
    const { sessionId, to, message, mediaUrl } = req.body;
    if (!sessionId || !to) {
      return res.status(400).json({ status: false, message: 'Device dan nomor tujuan wajib diisi.' });
    }
    if (!message && !mediaUrl) {
      return res.status(400).json({ status: false, message: 'Isi pesan teks atau URL media minimal salah satu.' });
    }

    if (mediaUrl) {
      await baileys.sendMediaMessage(sessionId, to, { mediaUrl, caption: message || '' });
    } else {
      await baileys.sendTextMessage(sessionId, to, message);
    }
    return res.json({ status: true, message: 'Pesan berhasil dikirim.' });
  } catch (err) {
    return res.status(400).json({ status: false, message: err.message });
  }
};
