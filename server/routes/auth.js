const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const auth = require('../middleware/auth');
const passport = require('passport');

router.post('/register', authController.register);
router.post('/login',    authController.login);
router.post('/logout',   authController.logout);
router.get('/me',        auth, authController.getMe);
router.patch('/me',      auth, authController.updateMe);
router.post('/connections/linkedin',   auth, authController.saveLinkedinConnection);
router.delete('/connections/linkedin', auth, authController.disconnectLinkedin);

const frontendUrl = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, "");

router.get('/google', passport.authenticate('google', { scope: ['profile', 'email'], session: false }));
router.get('/google/callback', passport.authenticate('google', { session: false, failureRedirect: `${frontendUrl}/login?error=oauth_failed` }), authController.oauthCallback);

router.get('/github', passport.authenticate('github', { scope: ['user:email'], session: false }));
router.get('/github/callback', passport.authenticate('github', { session: false, failureRedirect: `${frontendUrl}/login?error=oauth_failed` }), authController.oauthCallback);

module.exports = router;
