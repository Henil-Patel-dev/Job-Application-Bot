const router = require('express').Router();
const auth = require('../middleware/auth');
const { getQueue, enqueueTask, getTasks } = require('../controllers/autoApplyController');

router.post('/queue', auth, getQueue);
router.post('/task', auth, enqueueTask);
router.get('/tasks', auth, getTasks);

module.exports = router;
