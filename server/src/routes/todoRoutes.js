const express = require('express');
const c = require('../controllers/todoController');

const router = express.Router();

router.get('/month/:month', c.getMonth);
router.get('/day/:date', c.getDay);
router.put('/day/:date', c.putDay);

module.exports = router;