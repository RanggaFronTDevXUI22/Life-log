const express = require('express');
const c = require('../controllers/settingsController');

const router = express.Router();

router.get('/', c.getAll);
router.put('/', c.update);

module.exports = router;
