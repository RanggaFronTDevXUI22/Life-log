const express = require('express');
const c = require('../controllers/studyController');

const router = express.Router();

router.get('/plan', c.getPlan);
router.post('/plan', c.createPlan);
router.put('/plan/:id', c.updatePlan);
router.delete('/plan/:id', c.deletePlan);
router.get('/day/:date', c.getDay);
router.put('/day/:date/check', c.setCheck);

module.exports = router;