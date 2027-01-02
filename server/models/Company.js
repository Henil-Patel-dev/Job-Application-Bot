const mongoose = require('mongoose');

const companySchema = new mongoose.Schema({
  rootDomain:     { type: String, required: true, unique: true, lowercase: true, trim: true },
  name:           { type: String, required: true, trim: true },
  source:         { type: String, default: 'surat_it_db' },
  companyType:    { type: String, default: '' },
  locality:       { type: String, default: '' },
  websiteUrl:     { type: String, default: '' },
  linkedinUrl:    { type: String, default: '' },
  genericEmail:   { type: String, default: '' },
  techStack:      { type: [String], default: [] },
  hiringActive:   { type: Boolean, default: false },
  mxValid:        { type: Boolean, default: false },
  confidenceTier: { type: String, default: '' },
  status:         { type: String, default: 'ACTIVE' },
}, { timestamps: true });

companySchema.index({ hiringActive: -1, name: 1 });

module.exports = mongoose.model('Company', companySchema);
