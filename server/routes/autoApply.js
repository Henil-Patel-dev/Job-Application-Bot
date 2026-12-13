const router = require('express').Router();
const auth = require('../middleware/auth');
const { getQueue, enqueueTask, getTasks } = require('../controllers/autoApplyController');
const { addClient, removeClient, notifyUser } = require('../utils/sseManager');

router.post('/queue', auth, getQueue);
router.post('/task', auth, enqueueTask);
router.get('/tasks', auth, getTasks);
router.get('/task/:id/screenshot', auth, async (req, res) => {
  try {
    const path = require('path');
    const fs = require('fs');
    const mongoose = require('mongoose');
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid task ID' });
    }
    const AutoApplyTask = require('../models/AutoApplyTask');
    const task = await AutoApplyTask.findOne({ _id: req.params.id, user: req.user.id }).select('screenshotUrl').lean();
    if (!task || !task.screenshotUrl) {
      return res.status(404).json({ message: 'Screenshot not found' });
    }
    const filename = path.basename(task.screenshotUrl);
    const filePath = path.join(__dirname, '../../screenshots', filename);
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ message: 'Screenshot file not found' });
    }
    res.set('Cache-Control', 'private, no-store');
    res.set('X-Content-Type-Options', 'nosniff');
    res.sendFile(filePath);
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
});
router.patch('/task/:id/cancel', auth, async (req, res) => {
  try {
    const AutoApplyTask = require('../models/AutoApplyTask');
    const existing = await AutoApplyTask.findOne({ _id: req.params.id, user: req.user.id });
    if (!existing) return res.status(404).json({ message: 'Task not found' });

    const immediateStop = ['Queued', 'User Action Required'].includes(existing.status);
    existing.isCancelled = true;
    if (immediateStop) {
      existing.status = 'Failed';
      existing.logs.push({ message: 'Cancelled by user.' });
    }
    await existing.save();
    res.json({ ok: true, task: existing });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Re-queue a paused 'User Action Required' task (optionally with edited fieldOverrides / modeOverride)
router.patch('/task/:id/resume', auth, async (req, res) => {
  try {
    const AutoApplyTask = require('../models/AutoApplyTask');
    const { fieldOverrides, modeOverride } = req.body || {};
    const update = {
      status: 'Queued',
      isCancelled: false,
      $push: {
        logs: {
          message: Array.isArray(fieldOverrides) && fieldOverrides.length
            ? 'Re-queued with edited form fields.'
            : 'Re-queued by user.',
        },
      },
    };
    if (Array.isArray(fieldOverrides)) {
      update.fieldOverrides = fieldOverrides
        .filter((f) => f && typeof f.label === 'string' && f.label.trim())
        .map((f) => ({ label: f.label.trim(), value: String(f.value ?? '') }));
    }
    if (modeOverride === 'semi-auto' || modeOverride === 'fully-auto') {
      update.modeOverride = modeOverride;
    }
    const task = await AutoApplyTask.findOneAndUpdate(
      { _id: req.params.id, user: req.user.id, status: 'User Action Required' },
      update,
      { new: true }
    );
    if (!task) return res.status(404).json({ message: 'Task not found or not in User Action Required state.' });
    res.json({ ok: true, task });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Internal webhook: worker posts here when task state changes.
// Guarded by a shared secret (WORKER_SECRET) instead of JWT.
router.post('/notify', (req, res) => {
  const secret = req.headers['x-worker-secret'];
  if (!secret || secret !== process.env.WORKER_SECRET) {
    return res.status(403).json({ message: 'Forbidden' });
  }
  const { userId, taskId, status, log, screenshotUrl, filledFields } = req.body;
  if (!userId) return res.status(400).json({ message: 'userId required' });
  notifyUser(userId, { taskId, status, log, screenshotUrl, filledFields });
  res.json({ ok: true });
});

// SSE stream — frontend subscribes here for live task updates
router.get('/stream', auth, (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();

  const userId = String(req.user.id);
  addClient(userId, res);
  res.write(`data: ${JSON.stringify({ type: 'connected' })}\n\n`);

  const heartbeat = setInterval(() => {
    try { res.write(': ping\n\n'); } catch (_) { /* closed */ }
  }, 20000);

  req.on('close', () => {
    clearInterval(heartbeat);
    removeClient(userId, res);
  });
});

module.exports = router;
