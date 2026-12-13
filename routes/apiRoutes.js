const express = require('express');
const router = express.Router();
const requireApiKey = require('../middlewares/apiKeyMiddleware');
const apiCtrl = require('../controllers/apiController');

router.use(requireApiKey);
router.post('/send-message', apiCtrl.sendMessage);
router.post('/send-media', apiCtrl.sendMedia);
router.get('/device-status', apiCtrl.deviceStatus);

module.exports = router;
