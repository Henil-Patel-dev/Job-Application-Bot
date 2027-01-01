const mongoose = require('mongoose');

const autoApplyTaskSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  job: { type: mongoose.Schema.Types.ObjectId, ref: 'Job', required: true },
  status: { 
    type: String, 
    enum: ['Queued', 'Applying', 'Submitted', 'Failed', 'User Action Required'], 
    default: 'Queued' 
  },
  logs: [{ message: String, timestamp: { type: Date, default: Date.now } }],
  screenshotUrl: { type: String, default: null },
  encryptedCookies: { type: String, default: null },
  filledFields: [{ _id: false, label: String, value: String, required: Boolean, fieldType: String, options: [String] }],
  fieldOverrides: [{ _id: false, label: String, value: String }],
  modeOverride: { type: String, enum: ['semi-auto', 'fully-auto', null], default: null },
  isCancelled: { type: Boolean, default: false },
  // Set right before the submit click. A task with this set must never be re-queued automatically.
  submitAttemptedAt: { type: Date, default: null },
  // Set when the daily cap holds a task back; the worker skips it until then.
  deferredUntil: { type: Date, default: null },
}, { timestamps: true });

autoApplyTaskSchema.index({ user: 1, status: 1, createdAt: -1 });

// At most one live task per user and job, even under concurrent requests (MongoDB 6+).
autoApplyTaskSchema.index(
  { user: 1, job: 1 },
  { unique: true, partialFilterExpression: { status: { $in: ['Queued', 'Applying', 'User Action Required', 'Submitted'] } } }
);

const AutoApplyTask = mongoose.model('AutoApplyTask', autoApplyTaskSchema);
// Without the unique index, duplicates are possible: make a failed build impossible to miss.
AutoApplyTask.on?.('index', (err) => {
  if (err) console.error(`[AutoApplyTask] INDEX BUILD FAILED, duplicate protection is OFF. Remove duplicate tasks and restart: ${err.message}`);
});

module.exports = AutoApplyTask;
