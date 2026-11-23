const express = require('express');
const c = require('../controllers/statsController');

const router = express.Router();

router.get('/overview', c.overview);
router.get('/monthly', c.monthly);
router.get('/calendar/:month', c.calendar);

module.exports = router;