require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const session = require('express-session');
const MySQLStore = require('express-mysql-session')(session);
const cors = require('cors');
const path = require('path');

const { initDatabase, sequelize } = require('./models');
const baileys = require('./services/baileysService');
const webRoutes = require('./routes/webRoutes');
const apiRoutes = require('./routes/apiRoutes');

const app = express();
app.set('trust proxy', 1);

const server = http.createServer(app);
const io = new Server(server);

// Proteksi global agar unhandled promise rejection dari Baileys tidak mematikan server
process.on('unhandledRejection', (reason) => {
  console.error('[Process] Unhandled Rejection:', reason);
});
process.on('uncaughtException', (err) => {
  console.error('[Process] Uncaught Exception:', err);
});

const sessionStore = new MySQLStore({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASS || '',
  database: process.env.DB_NAME || 'altra_wagen',
  clearExpired: true,
  checkExpirationInterval: 15 * 60 * 1000,
  expiration: 24 * 60 * 60 * 1000,
  createDatabaseTable: true,
  schema: {
    tableName: 'sessions',
    columnNames: {
      session_id: 'session_id',
      expires: 'expires',
      data: 'data'
    }
  }
});

sessionStore.on('error', (err) => {
  console.error('[SessionStore] MySQL error:', err.message);
});

const sessionMiddleware = session({
  key: 'altra_wagen_sid',
  secret: process.env.SESSION_SECRET || 'altra-wagen-secret',
  store: sessionStore,
  resave: false,
  saveUninitialized: false,
  cookie: {
    maxAge: 24 * 60 * 60 * 1000,
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production' && process.env.USE_HTTPS === 'true'
  }
});

app.use(cors());
app.use(express.json({ limit: '25mb' }));
app.use(express.urlencoded({ extended: true, limit: '25mb' }));
app.use(sessionMiddleware);

// Bagikan session MySQL ke Socket.io & proteksi WebSocket
io.engine.use(sessionMiddleware);
io.use((socket, next) => {
  if (socket.request.session && socket.request.session.userId) {
    return next();
  }
  return next(new Error('Unauthorized'));
});

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

baileys.initSocketIO(io);

app.use('/api', apiRoutes);
app.use('/', webRoutes);

const PORT = Number(process.env.PORT) || 3000;

initDatabase().then(async () => {
  await baileys.restoreAllSessions();
  server.listen(PORT, () => {
    console.log(`🚀 altra-waGen berjalan di http://localhost:${PORT}`);
  });
});

// Graceful shutdown
function shutdown(signal) {
  console.log(`[Server] Menerima ${signal}, menutup server...`);
  server.close(async () => {
    await sequelize.close().catch(() => {});
    process.exit(0);
  });
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
