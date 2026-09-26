const router = require('express').Router();
const auth = require('../middleware/auth');
const { createApplication, getMyApplications, getApplicationById, generateCoverLetter, runAutoApply, recordOutcome, generateInterviewPrep } = require('../controllers/applicationController');

router.post('/',      auth, createApplication);
router.post('/cover-letter', auth, generateCoverLetter);
router.post('/auto-apply', auth, runAutoApply);
router.get('/me',     auth, getMyApplications);
router.get('/:id',    auth, getApplicationById);
router.patch('/:id/outcome', auth, recordOutcome);
router.post('/:id/interview-prep', auth, generateInterviewPrep);

module.exports = router;
