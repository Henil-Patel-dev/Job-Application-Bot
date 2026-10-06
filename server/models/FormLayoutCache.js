const mongoose = require('mongoose');

const formLayoutCacheSchema = new mongoose.Schema({
  urlHash: {
    type: String,
    required: true,
    unique: true
  },
  a11yTreeHash: {
    type: String,
    required: true
  },
  mappingRules: {
    type: Object,
    required: true
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('FormLayoutCache', formLayoutCacheSchema);
