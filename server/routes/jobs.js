const router = require('express').Router();
const auth = require('../middleware/auth');
const { getJobs, getJobById, createJob } = require('../controllers/jobController');

router.get('/',    auth, getJobs);
router.get('/:id', auth, getJobById);
router.post('/',   auth, createJob);

module.exports = router;
