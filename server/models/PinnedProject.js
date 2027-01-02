const mongoose = require('mongoose');

const pinnedProjectSchema = new mongoose.Schema({
  user:       { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  projectKey: { type: String, required: true },
  title:      { type: String, required: true },
  githubUrl:  { type: String, default: '' },
  liveUrl:    { type: String, default: '' },
  techTags:   { type: [String], default: [] },
}, { timestamps: true });

pinnedProjectSchema.index({ user: 1, projectKey: 1 }, { unique: true });

module.exports = mongoose.model('PinnedProject', pinnedProjectSchema);
