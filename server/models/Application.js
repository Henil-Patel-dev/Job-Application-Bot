const mongoose = require('mongoose');

const applicationSchema = new mongoose.Schema({
  user:       { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  job:        { type: mongoose.Schema.Types.ObjectId, ref: 'Job',  required: true },
  status:     {
    type:    String,
    enum:    ['applied', 'in review', 'interviewing', 'offer', 'rejected', 'no response'],
    default: 'applied'
  },
  source: { 
    type: String, 
    enum: ['manual', 'autoapply'], 
    default: 'manual' 
  },
  matchScore: { type: Number, default: null },
  scoreRationale: { type: String, default: '' },
  coverLetter: { type: String, default: '' },
  resumeSkillsSnapshot: { type: [String], default: [] },
  appliedAt:  { type: Date, default: Date.now },
  outcomeNote: { type: String, default: '' },
  outcomeAt:   { type: Date }
});

applicationSchema.index({ user: 1, appliedAt: -1 });
applicationSchema.index({ user: 1, job: 1 }, { unique: true });

module.exports = mongoose.model('Application', applicationSchema);
