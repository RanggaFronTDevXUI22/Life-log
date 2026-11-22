const express = require('express');
const c = require('../controllers/authController');

const router = express.Router();

router.get('/status', c.status);
router.post('/login', c.login);
router.post('/logout', c.logout);

module.exports = router;