const router = require('express').Router();
const auth = require('../middleware/auth');
const { getQueue } = require('../controllers/autoApplyController');

router.post('/queue', auth, getQueue);

module.exports = router;
