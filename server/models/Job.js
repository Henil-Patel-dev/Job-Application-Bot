const mongoose = require('mongoose');
const { computeJobHash } = require('../utils/jobHash');

const jobSchema = new mongoose.Schema({
  title:       { type: String, required: true },
  company:     { type: String, required: true },
  location:    { type: String, required: true },
  type:        { type: String, required: true },
  description: { type: String, required: true },
  skills:      [String],
  salary:      String,
  source:      String,
  sourceUrl:   String,
  jobHash:     { type: String, unique: true, sparse: true },
  scrapedAt:   { type: Date },
  postedAt:    { type: Date, default: Date.now },
  createdBy:   { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
});

jobSchema.index({ postedAt: -1 });

module.exports = mongoose.model('Job', jobSchema);
