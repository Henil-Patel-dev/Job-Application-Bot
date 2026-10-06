const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const upload = require('../middleware/upload');
const { uploadDocument, getDocuments } = require('../controllers/documentController');

router.post('/', auth, upload.single('document'), uploadDocument);
router.get('/', auth, getDocuments);

module.exports = router;
