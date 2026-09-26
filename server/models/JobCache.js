const mongoose = require('mongoose');

const jobCacheSchema = new mongoose.Schema({
  query: { type: String, required: true },
  location: { type: String, default: '' },
  source: { type: String, required: true },
  jobs: [mongoose.Schema.Types.Mixed],
  fetchedAt: { type: Date, default: Date.now },
  expiresAt: { type: Date, required: true }
});

jobCacheSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('JobCache', jobCacheSchema);
