const express = require('express');
const c = require('../controllers/syncController');

const router = express.Router();

router.post('/push', c.push);
router.get('/pull', c.pull);

module.exports = router;