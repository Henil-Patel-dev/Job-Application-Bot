const mongoose = require('mongoose');

const outreachDraftSchema = new mongoose.Schema({
  user:         { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  company:      { type: mongoose.Schema.Types.ObjectId, ref: 'Company' },
  job:          { type: mongoose.Schema.Types.ObjectId, ref: 'Job' },
  companyName:  { type: String, required: true },
  channel:      { type: String, enum: ['email', 'linkedin'], default: 'email' },
  recipient:    { type: String, default: '' },
  subject:      { type: String, default: '' },
  body:         { type: String, required: true },
  status:       { type: String, enum: ['STAGED', 'SENT', 'FAILED'], default: 'STAGED' },
  dispatchMode: { type: String, enum: ['assisted', 'smtp'], default: 'assisted' },
  error:        { type: String, default: '' },
  sentAt:       { type: Date },
}, { timestamps: true });

outreachDraftSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model('OutreachDraft', outreachDraftSchema);
