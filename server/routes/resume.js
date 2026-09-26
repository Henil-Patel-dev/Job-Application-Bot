const router = require('express').Router();
const auth = require('../middleware/auth');
const upload = require('../middleware/upload');
const { createResume, getMyResume } = require('../controllers/resumeController');

router.post('/', auth, upload.single('resume'), createResume);
router.get('/me', auth, getMyResume);

module.exports = router;
