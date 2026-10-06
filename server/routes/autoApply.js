const router = require('express').Router();
const auth = require('../middleware/auth');
const { getQueue, enqueueTask, getTasks } = require('../controllers/autoApplyController');
const { addClient, removeClient, notifyUser } = require('../utils/sseManager');

router.post('/queue', auth, getQueue);
router.post('/task', auth, enqueueTask);
router.get('/tasks', auth, getTasks);
router.patch('/task/:id/cancel', auth, async (req, res) => {
  try {
    const AutoApplyTask = require('../models/AutoApplyTask');
    const task = await AutoApplyTask.findOneAndUpdate(
      { _id: req.params.id, user: req.user.id },
      { isCancelled: true },
      { new: true }
    );
    if (!task) return res.status(404).json({ message: 'Task not found' });
    res.json({ ok: true, task });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Re-queue a paused 'User Action Required' task after the user solves the captcha
router.patch('/task/:id/resume', auth, async (req, res) => {
  try {
    const AutoApplyTask = require('../models/AutoApplyTask');
    const task = await AutoApplyTask.findOneAndUpdate(
      { _id: req.params.id, user: req.user.id, status: 'User Action Required' },
      { status: 'Queued', $push: { logs: { message: 'Re-queued by user after captcha resolution.' } } },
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
  const { userId, taskId, status, log } = req.body;
  if (!userId) return res.status(400).json({ message: 'userId required' });
  notifyUser(userId, { taskId, status, log });
  res.json({ ok: true });
});

// SSE stream — frontend subscribes here for live task updates
router.get('/stream', auth, (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  const userId = String(req.user.id);
  addClient(userId, res);
  res.write(`data: ${JSON.stringify({ type: 'connected' })}\n\n`);

  req.on('close', () => removeClient(userId, res));
});

module.exports = router;
