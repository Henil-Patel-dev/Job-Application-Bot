const mongoose = require('mongoose');

const resumeSchema = new mongoose.Schema({
  user:          { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  fileUrl:       String,
  extractedText: String,
  skills:        [String],
  uploadedAt:    { type: Date, default: Date.now }
});

resumeSchema.index({ user: 1 });

module.exports = mongoose.model('Resume', resumeSchema);
