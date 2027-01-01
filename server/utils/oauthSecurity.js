const crypto = require('crypto');
const bcrypt = require('bcryptjs');

const STATE_COOKIE = 'oauth_state';
const cookieOptions = () => ({ httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production' });

/** passport-oauth2 state store backed by a short-lived cookie (we run without sessions). */
const cookieStateStore = {
  store(req, callback) {
    const state = crypto.randomBytes(24).toString('hex');
    req.res.cookie(STATE_COOKIE, state, { ...cookieOptions(), maxAge: 10 * 60 * 1000 });
    callback(null, state);
  },
  verify(req, providedState, callback) {
    const match = new RegExp(`(?:^|;\\s*)${STATE_COOKIE}=([a-f0-9]+)`).exec(req.headers.cookie || '');
    req.res.clearCookie(STATE_COOKIE, cookieOptions());
    callback(null, Boolean(match && providedState && match[1] === providedState));
  },
};

/**
 * Attach a provider to an existing account that was found by verified email.
 * Registration never verified that address, so a password already on the account
 * may belong to someone who registered it first: retire it.
 */
async function linkProvider(user, field, providerId) {
  if (user[field]) return user;
  const alreadyVerified = Boolean(user.googleId || user.githubId);
  if (!alreadyVerified) {
    user.password = await bcrypt.hash(crypto.randomUUID(), 10);
  }
  user[field] = providerId;
  await user.save();
  return user;
}

module.exports = { cookieStateStore, linkProvider };
