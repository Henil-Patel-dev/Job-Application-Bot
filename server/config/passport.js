const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const GitHubStrategy = require('passport-github2').Strategy;
const User = require('../models/User');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { cookieStateStore, linkProvider } = require('../utils/oauthSecurity');

const generateRandomPassword = async () => {
  const password = crypto.randomUUID();
  const salt = await bcrypt.genSalt(10);
  return await bcrypt.hash(password, salt);
};

if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
  passport.use(new GoogleStrategy({
      clientID: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      callbackURL: process.env.BACKEND_URL ? `${process.env.BACKEND_URL}/api/auth/google/callback` : "/api/auth/google/callback",
      store: cookieStateStore,
    },
    async (accessToken, refreshToken, profile, done) => {
      try {
        const primaryEmail = profile.emails && profile.emails[0];
        const email = primaryEmail ? primaryEmail.value : null;
        const isVerified = Boolean(profile._json?.email_verified ?? primaryEmail?.verified);
        if (!email || !isVerified) {
          return done(null, false, { message: 'Verified Google email is required.' });
        }
        let user = await User.findOne({ email });
        if (user) {
          await linkProvider(user, 'googleId', profile.id);
          return done(null, user);
        }
        
        const hashedPassword = await generateRandomPassword();
        user = new User({
          name: profile.displayName,
          email: email,
          password: hashedPassword,
          googleId: profile.id
        });
        await user.save();
        return done(null, user);
      } catch (err) {
        return done(err, null);
      }
    }
  ));
}

if (process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET) {
  passport.use(new GitHubStrategy({
      clientID: process.env.GITHUB_CLIENT_ID,
      clientSecret: process.env.GITHUB_CLIENT_SECRET,
      callbackURL: process.env.BACKEND_URL ? `${process.env.BACKEND_URL}/api/auth/github/callback` : "/api/auth/github/callback",
      scope: ['user:email'],
      store: cookieStateStore,
    },
    async (accessToken, refreshToken, profile, done) => {
      try {
        const verifiedEmail = Array.isArray(profile.emails)
          ? (profile.emails.find(e => e.primary && e.verified) || profile.emails.find(e => e.verified))
          : null;
        const email = verifiedEmail ? verifiedEmail.value : null;
        if (!email) {
          return done(null, false, { message: 'GitHub account must have a verified email address.' });
        }
        
        let user = await User.findOne({ email });
        if (user) {
          await linkProvider(user, 'githubId', profile.id);
          return done(null, user);
        }
        
        const hashedPassword = await generateRandomPassword();
        user = new User({
          name: profile.displayName || profile.username,
          email: email,
          password: hashedPassword,
          githubId: profile.id
        });
        await user.save();
        return done(null, user);
      } catch (err) {
        return done(err, null);
      }
    }
  ));
}

module.exports = passport;
