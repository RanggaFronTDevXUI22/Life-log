const express = require('express');
const c = require('../controllers/backupController');

const router = express.Router();

router.get('/', c.list);
router.post('/', c.create);
router.post('/restore', c.restore);

module.exports = router;