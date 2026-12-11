const express = require('express');
const c = require('../controllers/notesController');

const router = express.Router();

router.get('/day/:date', c.getDay);
router.post('/day/:date', c.create);
router.put('/:id', c.update);
router.delete('/:id', c.remove);

module.exports = router;