const express = require('express');
const c = require('../controllers/templateController');

const router = express.Router();

router.get('/', c.getAll);
router.get('/active/:type', c.getActive);
router.get('/:id', c.getOne);
router.post('/', c.create);
router.put('/:id', c.update);
router.put('/:id/activate', c.activate);
router.delete('/:id', c.remove);

module.exports = router;