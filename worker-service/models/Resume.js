const mongoose = require('mongoose');

const resumeSchema = new mongoose.Schema({
  user:          { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  fileUrl:       String,
  extractedText: String,
  skills:        [String],
  summary:       String,
  uploadedAt:    { type: Date, default: Date.now }
});

module.exports = mongoose.model('Resume', resumeSchema);
