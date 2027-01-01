const User = require('../models/User');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { cleanAnswers } = require('../utils/answers');

const COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  maxAge: 24 * 60 * 60 * 1000,
};

exports.register = async (req, res) => {
  try {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!name || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ message: 'Valid name and email are required.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters.' });
    }

    let user = await User.findOne({ email });
    if (user) return res.status(400).json({ message: 'User already exists' });

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    user = new User({ name, email, password: hashedPassword });
    await user.save();
    res.status(201).json({ message: 'User registered successfully' });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
};

exports.login = async (req, res) => {
  try {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }
    const user = await User.findOne({ email });
    if (!user) return res.status(401).json({ message: 'Invalid credentials' });

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(401).json({ message: 'Invalid credentials' });

    const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET, { expiresIn: '1d' });
    res.cookie('token', token, COOKIE_OPTIONS);
    res.json({ user: { name: user.name, email: user.email } });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
};

exports.logout = (_req, res) => {
  res.clearCookie('token', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
  });
  res.json({ ok: true });
};

exports.oauthCallback = (req, res) => {
  const frontendUrl = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, "");
  if (!req.user) {
    return res.redirect(`${frontendUrl}/login?error=oauth_failed`);
  }
  const token = jwt.sign({ userId: req.user._id }, process.env.JWT_SECRET, { expiresIn: '1d' });
  res.cookie('token', token, COOKIE_OPTIONS);
  res.redirect(`${frontendUrl}/oauth/callback`);
};

exports.getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('-password -connections.linkedin.encryptedCookies');
    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json(user);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
};

exports.updateMe = async (req, res) => {
  try {
    const { name, phone, location, headline, about, preferences, settings, autoApply } = req.body || {};
    const update = {};
    if (typeof name === 'string')     update.name = name.trim();
    if (typeof phone === 'string')    update.phone = phone.trim();
    if (typeof location === 'string') update.location = location.trim();
    if (typeof headline === 'string') update.headline = headline.trim();
    if (typeof about === 'string')    update.about = about.trim();

    if (preferences && typeof preferences === 'object') {
      if (preferences.jobRole !== undefined)    update['preferences.jobRole'] = String(preferences.jobRole);
      if (preferences.location !== undefined)   update['preferences.location'] = String(preferences.location);
      if (preferences.experience !== undefined) update['preferences.experience'] = String(preferences.experience);
      if (preferences.salary !== undefined)     update['preferences.salary'] = String(preferences.salary);
      if (preferences.jobType !== undefined)    update['preferences.jobType'] = String(preferences.jobType);
    }

    if (settings && typeof settings === 'object') {
      if (typeof settings.emailAlerts === 'boolean')      update['settings.emailAlerts'] = settings.emailAlerts;
      if (typeof settings.weeklyDigest === 'boolean')     update['settings.weeklyDigest'] = settings.weeklyDigest;
      if (typeof settings.autoApplyConfirm === 'boolean') update['settings.autoApplyConfirm'] = settings.autoApplyConfirm;
    }

    if (autoApply && typeof autoApply === 'object') {
      if (typeof autoApply.active === 'boolean') update['autoApply.active'] = autoApply.active;
      if (autoApply.mode === 'semi-auto' || autoApply.mode === 'fully-auto') update['autoApply.mode'] = autoApply.mode;
      if (autoApply.minMatchScore !== undefined) {
        const score = Number(autoApply.minMatchScore);
        if (Number.isFinite(score)) update['autoApply.minMatchScore'] = Math.min(100, Math.max(0, Math.round(score)));
      }
      if (Array.isArray(autoApply.answers)) update['autoApply.answers'] = cleanAnswers(autoApply.answers);
      if (autoApply.maxPerDay !== undefined) {
        const max = Number(autoApply.maxPerDay);
        if (Number.isFinite(max)) update['autoApply.maxPerDay'] = Math.min(50, Math.max(1, Math.round(max)));
      }
    }

    const user = await User.findByIdAndUpdate(
      req.user.id,
      { $set: update },
      { new: true, runValidators: true }
    ).select('-password -connections.linkedin.encryptedCookies');

    res.json(user);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
};

function extractLiAt(raw) {
  const str = String(raw || '').trim();
  const match = str.match(/(?:^|;\s*)li_at=([^;\s]+)/);
  return (match ? match[1] : str).replace(/^["']|["']$/g, '').trim();
}

exports.saveLinkedinConnection = async (req, res) => {
  try {
    const value = extractLiAt(req.body?.cookie);
    if (value.length < 20) {
      return res.status(400).json({ message: 'Invalid li_at cookie value.' });
    }
    const { encryptCookies } = require('../utils/cookieCrypto');
    const encryptedCookies = encryptCookies([
      { name: 'li_at', value, domain: '.linkedin.com', path: '/', httpOnly: true, secure: true }
    ]);
    const updatedAt = new Date();
    await User.findByIdAndUpdate(req.user.id, {
      $set: { 'connections.linkedin': { connected: true, encryptedCookies, updatedAt } }
    });
    res.json({ connected: true, updatedAt });
  } catch (err) {
    console.error('Save LinkedIn Cookie Error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

exports.disconnectLinkedin = async (req, res) => {
  try {
    await User.findByIdAndUpdate(req.user.id, {
      $set: { 'connections.linkedin': { connected: false, encryptedCookies: '', updatedAt: null } }
    });
    res.json({ connected: false });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
};
