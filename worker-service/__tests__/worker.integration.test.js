/**
 * The whole worker against a real (in-memory) MongoDB, a real browser and a LOCAL
 * fake employer site: queue -> claim -> fill -> submit -> records. No real site.
 */
const http = require('http');

delete process.env.GEMINI_API_KEY;
delete process.env.GOOGLE_API_KEY;
process.env.AES_SECRET = process.env.AES_SECRET || 'x'.repeat(40);

// The only thing relaxed: the fixture lives on loopback, which production refuses.
jest.mock('../utils/urlValidator', () => ({ assertSafeExternalUrl: async () => {}, isSafeExternalUrl: () => true, isPrivateIp: () => false }));
jest.setTimeout(120000);

const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

const FORM = `<!doctype html><html><body><form method="post" action="/applications" enctype="multipart/form-data">
  <label for="fn">First Name *</label><input id="fn" name="fn" required>
  <label for="ln">Last Name *</label><input id="ln" name="ln" required>
  <label for="em">Email *</label><input id="em" type="email" name="em" required>
  <label for="cv">Resume *</label><input id="cv" type="file" name="resume" required>
  <button type="submit">Submit application</button></form></body></html>`;

let mongod; let site; let base; let posts; let orchestrator; let models;

beforeAll(async () => {
  site = http.createServer((req, res) => {
    if (req.method === 'POST' && req.url === '/applications') {
      posts += 1;
      req.resume();
      return req.on('end', () => { res.writeHead(303, { Location: '/thanks' }); res.end(); });
    }
    if (req.url === '/cv.pdf') return res.end('%PDF-1.4 test');
    res.writeHead(200, { 'Content-Type': 'text/html' });
    if (req.url === '/nobutton') return res.end(FORM.replace(/<button.*<\/button>/, ''));
    if (req.url === '/question') return res.end(FORM.replace('<button', '<label for="q">Notice period *</label><input id="q" name="q" required><button'));
    return res.end(req.url === '/thanks' ? '<h1>Thank you for applying!</h1>' : FORM);
  });
  await new Promise((r) => site.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${site.address().port}`;
  process.env.MAIN_API_URL = `${base}/api`;

  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  models = {
    User: require('../models/User'), Job: require('../models/Job'), Resume: require('../models/Resume'),
    Application: require('../models/Application'), Task: require('../models/AutoApplyTask'),
  };
  await models.Task.init(); // build indexes before relying on them
  orchestrator = require('../utils/orchestrator');
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongod.stop();
  await new Promise((r) => site.close(r));
});

beforeEach(async () => {
  posts = 0;
  jest.spyOn(console, 'log').mockImplementation(() => {});
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  await Promise.all(Object.values(models).map((m) => m.deleteMany({})));
});

async function seed({ mode = 'fully-auto', maxPerDay = 20, jobs = 1 } = {}) {
  const user = await models.User.create({ name: 'Asha Rao', email: 'asha@example.com', autoApply: { active: true, mode, maxPerDay } });
  await models.Resume.create({ user: user._id, fileUrl: `${base}/cv.pdf` });
  const tasks = [];
  for (let i = 0; i < jobs; i += 1) {
    const job = await models.Job.create({ title: `Dev ${i}`, company: 'Acme', location: 'Pune', description: 'd', type: 'Full-time', source: 'greenhouse', sourceUrl: `${base}/form?${i}`, jobHash: `h${i}` });
    tasks.push(await models.Task.create({ user: user._id, job: job._id }));
  }
  return { user, tasks };
}

test('fully-auto: submits once, records the application, and never repeats it', async () => {
  const { user, tasks } = await seed();
  await orchestrator.processPendingApplications();
  await orchestrator.processPendingApplications();

  const task = await models.Task.findById(tasks[0]._id).lean();
  expect(task.status).toBe('Submitted');
  expect(task.submitAttemptedAt).toBeInstanceOf(Date);
  expect(await models.Application.countDocuments({ user: user._id, source: 'autoapply' })).toBe(1);
  expect(posts).toBe(1);
});

test('semi-auto pauses for the user and sends nothing', async () => {
  const { tasks } = await seed({ mode: 'semi-auto' });
  await orchestrator.processPendingApplications();
  const task = await models.Task.findById(tasks[0]._id).lean();
  expect(task.status).toBe('User Action Required');
  expect(task.filledFields.map((f) => f.value)).toContain('asha@example.com');
  expect(posts).toBe(0);
});

test('the daily cap holds across queued tasks and the rest are deferred', async () => {
  await seed({ maxPerDay: 1, jobs: 3 });
  await orchestrator.processPendingApplications();
  const tasks = await models.Task.find().lean();
  expect(posts).toBe(1);
  expect(tasks.filter((t) => t.status === 'Queued' && t.deferredUntil > new Date())).toHaveLength(2);
});

test('the database refuses a second live task for the same job', async () => {
  const { user, tasks } = await seed();
  await expect(models.Task.create({ user: user._id, job: tasks[0].job })).rejects.toMatchObject({ code: 11000 });
});

test('a crashed run that already clicked submit is handed to the user, not retried', async () => {
  const { tasks } = await seed();
  await models.Task.collection.updateOne({ _id: tasks[0]._id }, {
    $set: { status: 'Applying', submitAttemptedAt: new Date(), updatedAt: new Date(Date.now() - 3600e3) },
  });
  await require('../utils/staleTaskSweeper').sweepStaleTasks();
  await orchestrator.processPendingApplications();
  expect((await models.Task.findById(tasks[0]._id)).status).toBe('User Action Required');
  expect(posts).toBe(0);
});

test('a saved answer fills the matching question and counts as the user\'s own', async () => {
  const { user, tasks } = await seed();
  await models.User.findByIdAndUpdate(user._id, { $set: { 'autoApply.answers': [{ question: 'Notice period', answer: '30 days' }] } });
  await models.Job.updateMany({}, { sourceUrl: `${base}/question` });
  await orchestrator.processPendingApplications();
  const task = await models.Task.findById(tasks[0]._id).lean();
  expect(task.status).toBe('Submitted');
  expect(posts).toBe(1);
});

test('no submit button: the attempt marker is cleared, so the job is not treated as sent', async () => {
  const { tasks } = await seed();
  await models.Job.updateMany({}, { sourceUrl: `${base}/nobutton` });
  await orchestrator.processPendingApplications();
  const task = await models.Task.findById(tasks[0]._id).lean();
  expect(task.status).toBe('User Action Required');
  expect(task.submitAttemptedAt).toBeNull();
});
