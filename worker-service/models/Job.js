const mongoose = require('mongoose');

/**
 * Job model — duplicated from server/models/Job.js.
 *
 * IMPORTANT: This is an intentional duplication (see ADR-0004). If the
 * schema changes in server/models/Job.js, update this file too.
 *
 * jobHash: sha1(title|company|location) — the dedup key and upsert filter.
 * scrapedAt: stamped on every successful upsert.
 */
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
  createdBy:   { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  postedAt:    { type: Date, default: Date.now },
});

module.exports = mongoose.model('Job', jobSchema);
