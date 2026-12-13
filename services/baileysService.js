const {
  default: makeWASocket,
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestBaileysVersion
} = require('@whiskeysockets/baileys');
const pino = require('pino');
const path = require('path');
const fs = require('fs');
const QRCode = require('qrcode');
const axios = require('axios');
const { Device, MessageLog } = require('../models');

const sessions = new Map();
const reconnectTimers = new Map();
const manualStops = new Set();
let ioInstance = null;

function initSocketIO(io) {
  ioInstance = io;
}

function getSessionDir(sessionId) {
  return path.join(__dirname, '..', 'sessions', sessionId);
}

function clearReconnectTimer(sessionId) {
  if (reconnectTimers.has(sessionId)) {
    clearTimeout(reconnectTimers.get(sessionId));
    reconnectTimers.delete(sessionId);
  }
}

function normalizePhone(number) {
  let clean = number.toString().replace(/[^0-9]/g, '');
  if (clean.startsWith('0')) clean = '62' + clean.slice(1);
  return clean;
}

function formatJid(target) {
  const str = String(target || '').trim();
  // Pertahankan JID grup (@g.us), user (@s.whatsapp.net), atau @lid
  if (str.endsWith('@g.us') || str.endsWith('@s.whatsapp.net') || str.endsWith('@lid')) {
    return str;
  }
  const clean = normalizePhone(str);
  if (!clean) throw new Error('Nomor tujuan tidak valid.');
  return `${clean}@s.whatsapp.net`;
}

async function emitStatus(sessionId, status, extra = {}) {
  await Device.update({ status }, { where: { sessionId } }).catch(() => {});
  if (ioInstance) {
    ioInstance.emit('device:status', { sessionId, status, ...extra });
  }
}

async function startSession(sessionId, usePairingCode = false, phoneNumber = null) {
  try {
    clearReconnectTimer(sessionId);
    manualStops.delete(sessionId);

    // Tutup socket lama jika masih ada untuk mencegah konflik sesi ganda
    if (sessions.has(sessionId)) {
      try {
        sessions.get(sessionId).end();
      } catch (_) {}
      sessions.delete(sessionId);
    }

    const sessionDir = getSessionDir(sessionId);
    if (!fs.existsSync(sessionDir)) fs.mkdirSync(sessionDir, { recursive: true });

    const { state, saveCreds } = await useMultiFileAuthState(sessionDir);
    const { version } = await fetchLatestBaileysVersion();

    await emitStatus(sessionId, 'connecting');

    const sock = makeWASocket({
      version,
      logger: pino({ level: 'silent' }),
      auth: state,
      printQRInTerminal: false,
      browser: ['altra-waGen', 'Chrome', '2.0.0'],
      syncFullHistory: false
    });

    sessions.set(sessionId, sock);

    // Pairing Code Mode dengan normalisasi 08 -> 628 dan validasi socket aktif
    if (usePairingCode && phoneNumber && !sock.authState.creds.registered) {
      setTimeout(async () => {
        if (sessions.get(sessionId) !== sock) return;
        try {
          const cleanPhone = normalizePhone(phoneNumber);
          const code = await sock.requestPairingCode(cleanPhone);
          if (ioInstance) {
            ioInstance.emit('device:pairing', { sessionId, code });
          }
        } catch (err) {
          console.error(`[Baileys] Pairing code error (${sessionId}):`, err.message);
          if (ioInstance) {
            ioInstance.emit('device:error', {
              sessionId,
              message: 'Gagal membuat Pairing Code. Pastikan nomor valid.'
            });
          }
        }
      }, 3000);
    }

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', async (update) => {
      // Abaikan event dari socket lama yang sudah digantikan
      if (sessions.get(sessionId) !== sock) return;

      const { connection, lastDisconnect, qr } = update;

      if (qr && !usePairingCode) {
        try {
          const qrImage = await QRCode.toDataURL(qr);
          if (ioInstance) {
            ioInstance.emit('device:qr', { sessionId, qr: qrImage });
          }
        } catch (err) {
          console.error(`[Baileys] QR encode error (${sessionId}):`, err.message);
        }
      }

      if (connection === 'open') {
        const connectedPhone = sock.user?.id?.split(':')[0] || null;
        await Device.update(
          { status: 'connected', phoneNumber: connectedPhone },
          { where: { sessionId } }
        ).catch(() => {});
        await emitStatus(sessionId, 'connected', { phoneNumber: connectedPhone });
        console.log(`[Baileys] Session ${sessionId} terhubung (${connectedPhone})`);
      }

      if (connection === 'close') {
        const statusCode = lastDisconnect?.error?.output?.statusCode;
        sessions.delete(sessionId);
        await emitStatus(sessionId, 'disconnected');

        // Jika dihentikan manual oleh user, jangan auto-reconnect
        if (manualStops.has(sessionId)) {
          console.log(`[Baileys] Session ${sessionId} dihentikan secara manual.`);
          return;
        }

        const isFatalSession =
          statusCode === DisconnectReason.loggedOut ||
          statusCode === DisconnectReason.badSession;

        const isReplaced = statusCode === DisconnectReason.connectionReplaced;

        if (isFatalSession) {
          console.log(`[Baileys] Session ${sessionId} loggedOut/corrupt (code: ${statusCode}). Menghapus folder sesi...`);
          fs.rmSync(sessionDir, { recursive: true, force: true });
          await Device.update({ phoneNumber: null }, { where: { sessionId } }).catch(() => {});
        } else if (isReplaced) {
          console.log(`[Baileys] Session ${sessionId} digantikan oleh sesi lain (connectionReplaced).`);
        } else {
          console.log(`[Baileys] Koneksi ${sessionId} terputus (code: ${statusCode}). Auto-reconnect dalam 5 detik...`);
          clearReconnectTimer(sessionId);
          const timer = setTimeout(() => {
            reconnectTimers.delete(sessionId);
            startSession(sessionId);
          }, 5000);
          reconnectTimers.set(sessionId, timer);
        }
      }
    });

    // Listener Pesan Masuk + Webhook
    sock.ev.on('messages.upsert', async ({ messages, type }) => {
      if (type !== 'notify') return;
      for (const msg of messages) {
        if (!msg.message || msg.key.fromMe) continue;
        const remoteJid = msg.key.remoteJid;
        // Abaikan update Status WhatsApp
        if (!remoteJid || remoteJid === 'status@broadcast') continue;

        const text =
          msg.message.conversation ||
          msg.message.extendedTextMessage?.text ||
          msg.message.imageMessage?.caption ||
          msg.message.videoMessage?.caption ||
          msg.message.documentMessage?.caption ||
          '[Media/Non-Text]';

        await MessageLog.create({
          sessionId,
          direction: 'inbound',
          remoteJid,
          messageType: 'text',
          content: text,
          status: 'success'
        }).catch((err) => console.error('[DB] Gagal simpan inbound log:', err.message));

        const device = await Device.findOne({ where: { sessionId } }).catch(() => null);
        if (device?.webhookUrl) {
          axios
            .post(
              device.webhookUrl,
              {
                sessionId,
                from: remoteJid,
                pushName: msg.pushName || '',
                message: text,
                timestamp: msg.messageTimestamp
              },
              { timeout: 5000 }
            )
            .catch((err) => {
              console.error(`[Webhook] Gagal kirim ke ${device.webhookUrl}:`, err.message);
            });
        }
      }
    });

    return sock;
  } catch (error) {
    console.error(`[Baileys] Critical error pada session ${sessionId}:`, error.message);
    await emitStatus(sessionId, 'disconnected');
  }
}

async function stopSession(sessionId, deleteFiles = false) {
  clearReconnectTimer(sessionId);
  manualStops.add(sessionId);

  const sock = sessions.get(sessionId);
  if (sock) {
    sessions.delete(sessionId);
    try {
      if (sock.user) {
        await sock.logout();
      } else {
        sock.end();
      }
    } catch (_) {
      try {
        sock.end();
      } catch (__) {}
    }
  }

  if (deleteFiles) {
    const dir = getSessionDir(sessionId);
    if (fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
    await Device.update({ phoneNumber: null }, { where: { sessionId } }).catch(() => {});
  }

  await emitStatus(sessionId, 'disconnected');
}

function getAuthenticatedSocket(sessionId) {
  const sock = sessions.get(sessionId);
  if (!sock || !sock.user) {
    throw new Error('Device belum terhubung. Silakan hubungkan via QR/Pairing Code terlebih dahulu.');
  }
  return sock;
}

async function sendTextMessage(sessionId, to, message) {
  const sock = getAuthenticatedSocket(sessionId);
  const jid = formatJid(to);

  try {
    const result = await sock.sendMessage(jid, { text: String(message) });
    await MessageLog.create({
      sessionId,
      direction: 'outbound',
      remoteJid: jid,
      messageType: 'text',
      content: String(message),
      status: 'success'
    });
    return result;
  } catch (err) {
    await MessageLog.create({
      sessionId,
      direction: 'outbound',
      remoteJid: jid,
      messageType: 'text',
      content: String(message),
      status: 'failed',
      errorMessage: err.message
    }).catch(() => {});
    throw err;
  }
}

async function sendMediaMessage(sessionId, to, { mediaUrl, base64, mimetype, filename, caption }) {
  const sock = getAuthenticatedSocket(sessionId);
  const jid = formatJid(to);
  let buffer;

  if (base64) {
    const match = base64.match(/^data:(.*?);base64,/);
    if (!mimetype && match) mimetype = match[1];
    const cleanBase64 = base64.replace(/^data:.*?;base64,/, '');
    buffer = Buffer.from(cleanBase64, 'base64');
  } else if (mediaUrl) {
    const res = await axios.get(mediaUrl, {
      responseType: 'arraybuffer',
      timeout: 15000,
      maxContentLength: 20 * 1024 * 1024
    });
    buffer = Buffer.from(res.data, 'binary');
    if (!mimetype) {
      mimetype = (res.headers['content-type'] || 'application/octet-stream').split(';')[0].trim();
    }
  } else {
    throw new Error('Wajib menyertakan mediaUrl atau base64.');
  }

  mimetype = mimetype || 'application/octet-stream';

  let payload = {};
  if (mimetype.startsWith('image/')) {
    payload = { image: buffer, caption: caption || '' };
  } else if (mimetype.startsWith('video/')) {
    payload = { video: buffer, caption: caption || '' };
  } else {
    payload = {
      document: buffer,
      mimetype,
      fileName: filename || 'document',
      caption: caption || ''
    };
  }

  try {
    const result = await sock.sendMessage(jid, payload);
    await MessageLog.create({
      sessionId,
      direction: 'outbound',
      remoteJid: jid,
      messageType: mimetype.startsWith('image/')
        ? 'image'
        : mimetype.startsWith('video/')
        ? 'video'
        : 'document',
      content: caption || filename || mediaUrl || '[Base64 Media]',
      status: 'success'
    });
    return result;
  } catch (err) {
    await MessageLog.create({
      sessionId,
      direction: 'outbound',
      remoteJid: jid,
      messageType: 'media',
      content: caption || filename || 'Media',
      status: 'failed',
      errorMessage: err.message
    }).catch(() => {});
    throw err;
  }
}

async function restoreAllSessions() {
  const devices = await Device.findAll();
  for (const device of devices) {
    const dir = getSessionDir(device.sessionId);
    const credsPath = path.join(dir, 'creds.json');
    if (fs.existsSync(credsPath)) {
      startSession(device.sessionId);
    } else {
      await Device.update({ status: 'disconnected' }, { where: { id: device.id } });
    }
  }
}

module.exports = {
  initSocketIO,
  startSession,
  stopSession,
  sendTextMessage,
  sendMediaMessage,
  restoreAllSessions,
  sessions
};
