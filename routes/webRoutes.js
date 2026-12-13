const express = require('express');
const router = express.Router();
const requireAuth = require('../middlewares/authMiddleware');
const authCtrl = require('../controllers/authController');
const dashCtrl = require('../controllers/dashboardController');

router.get('/login', authCtrl.showLogin);
router.post('/login', authCtrl.login);
router.get('/logout', authCtrl.logout);

router.use(requireAuth);
router.get('/', dashCtrl.index);
router.post('/auth/change-password', authCtrl.changePassword);
router.post('/devices', dashCtrl.createDevice);
router.post('/devices/:sessionId/connect', dashCtrl.connectDevice);
router.post('/devices/:sessionId/disconnect', dashCtrl.disconnectDevice);
router.delete('/devices/:sessionId', dashCtrl.deleteDevice);
router.post('/devices/:sessionId/regenerate-key', dashCtrl.regenerateKey);
router.post('/devices/:sessionId/webhook', dashCtrl.updateWebhook);
router.post('/test-send', dashCtrl.testSend);

module.exports = router;
