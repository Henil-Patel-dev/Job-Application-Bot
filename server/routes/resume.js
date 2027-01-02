const router = require('express').Router();
const auth = require('../middleware/auth');
const upload = require('../middleware/upload');
const { createResume, getMyResume, getResumeFile, getResumeFileInternal, updateResumeSkills } = require('../controllers/resumeController');

router.post('/', auth, upload.single('resume'), createResume);
router.get('/me', auth, getMyResume);
router.patch('/skills', auth, updateResumeSkills);
router.get('/file', auth, getResumeFile);
router.get('/internal/:userId/file', getResumeFileInternal);

module.exports = router;
