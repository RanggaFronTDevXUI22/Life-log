const express = require('express');
const c = require('../controllers/journalController');

const router = express.Router();

router.get('/', c.getAll);
router.get('/by-period/:type/:periodKey', c.getByPeriod);
router.put('/by-period/:type/:periodKey', c.save);
router.get('/:id', c.getOne);
router.delete('/:id', c.remove);

module.exports = router;