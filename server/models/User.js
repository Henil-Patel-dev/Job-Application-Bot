const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name:     { type: String, required: true },
  email:    { type: String, required: true, unique: true },
  password: { type: String },
  googleId: { type: String, sparse: true },
  githubId: { type: String, sparse: true },
  role:     { type: String, default: 'jobseeker' },
  phone:    { type: String, default: '' },
  location: { type: String, default: '' },
  headline: { type: String, default: '' },
  about:    { type: String, default: '' },
  preferences: {
    jobRole: { type: String, default: '' },
    locations: { type: String, default: '' },
    minSalary: { type: Number, default: 5 },
    experienceLevel: { type: String, default: '' },
    minMatchScore: { type: Number, default: 75 },
    jobTypes: {
      fullTime: { type: Boolean, default: true },
      remote: { type: Boolean, default: true },
      hybrid: { type: Boolean, default: false }
    },
    other: {
      techOnly: { type: Boolean, default: false },
      startups: { type: Boolean, default: false },
      international: { type: Boolean, default: false }
    }
  },
  settings: {
    notifications: {
      email: { type: Boolean, default: true },
      jobAlerts: { type: Boolean, default: true },
      applicationUpdates: { type: Boolean, default: true }
    },
    privacy: {
      profileVisible: { type: Boolean, default: true },
      aiShare: { type: Boolean, default: true },
      activityStatus: { type: Boolean, default: false }
    }
  },
  autoApply: {
    active: { type: Boolean, default: false },
    mode: { type: String, enum: ['semi-auto', 'fully-auto'], default: 'semi-auto' },
    maxPerDay: { type: Number, default: 20 },
    minMatchScore: { type: Number, default: 75 },
    salaryPreference: { type: Boolean, default: true },
    locationPreference: { type: Boolean, default: true },
    generateCoverLetters: { type: Boolean, default: true },
    notifications: { type: Boolean, default: true }
  },
  connections: {
    linkedin: {
      connected: { type: Boolean, default: false },
      encryptedCookies: { type: String, default: '' },
      updatedAt: { type: Date }
    }
  },
  savedJobs:         [{ type: mongoose.Schema.Types.ObjectId, ref: 'Job' }],
  hiddenJobs:        [{ type: mongoose.Schema.Types.ObjectId, ref: 'Job' }],
  blockedCompanies:  [{ type: String }],
  followedCompanies: [{ type: String }],
  answerMemory: [{
    question:  { type: String, required: true },
    answer:    { type: String, default: '' },
    rule:      { type: String, enum: ['auto_fill', 'always_ask'], default: 'auto_fill' },
    updatedAt: { type: Date, default: Date.now },
  }],
});

module.exports = mongoose.model('User', userSchema);
