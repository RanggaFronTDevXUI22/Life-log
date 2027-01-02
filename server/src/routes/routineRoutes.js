const express = require('express');
const c = require('../controllers/routineController');

const router = express.Router();

router.get('/templates', c.listTemplates);
router.post('/templates', c.createTemplate);
router.put('/templates/:id', c.updateTemplate);
router.put('/templates/:id/activities', c.saveActivities);
router.delete('/templates/:id', c.removeTemplate);

module.exports = router;
