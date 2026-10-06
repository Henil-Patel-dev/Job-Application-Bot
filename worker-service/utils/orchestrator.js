const atsRegistry = require('./ats/index');
require('../models/Job'); // Ensure Job schema is registered for population
const Application = require('../models/Application');
const User = require('../models/User');

/**
 * processOne(app)
 *
 * Routes a single pending Application through the correct automation path.
 * Semi-auto guard is applied once here, before any routing decision.
 */
async function processOne(app) {
  const job = app.jobId;
  const user = app.userId;

  if (!job || !user) {
    console.error(`[Orchestrator] Invalid app ${app._id} missing job or user.`);
    return;
  }

  console.log(`[Orchestrator] Processing application ${app._id} for Job ${job._id}`);

  // Semi-auto guard: applies regardless of ATS or Playwright path
  if (user.automationMode === 'semi-auto') {
    console.log(`[Orchestrator] User is in semi-auto mode. Pausing for manual action.`);
    app.status = 'manual_action_required';
    await app.save();
    return;
  }

  const url = job.sourceUrl || '';
  const adapter = atsRegistry.getAdapterForUrl(url);

  if (adapter) {
    console.log(`[Orchestrator] Job matches open platform. Routing to ATS Adapter (${adapter.platformName}).`);
    const result = await adapter.apply(job, user.profile || {});
    app.status = result.success ? 'applied' : 'failed';
    await app.save();
    console.log(`[Orchestrator] ATS Adapter result: ${result.message}`);
  } else {
    console.log(`[Orchestrator] Closed platform detected. Routing to Playwright worker.`);
    // For MVP, we mock the playwright execution logic here.
    // In reality, this would use a11yExtractor + geminiMapper + formFiller.
    console.log('[Orchestrator] Simulating Playwright filling form...');
    await new Promise(r => setTimeout(r, 1000));
    app.status = 'applied';
    await app.save();
    console.log('[Orchestrator] Playwright application submitted.');
  }
}

async function processPendingApplications() {
  console.log('[Orchestrator] Polling for pending applications...');

  try {
    const pendingApps = await Application
      .find({ status: 'pending' })
      .populate('jobId')
      .populate('userId')
      .limit(10);

    if (pendingApps.length === 0) {
      console.log('[Orchestrator] No pending applications found.');
      return;
    }

    for (const app of pendingApps) {
      await processOne(app);
    }
  } catch (err) {
    console.error('[Orchestrator] Error processing applications:', err.message);
  }
}

module.exports = {
  processPendingApplications,
  // Exported for testing; treat as internal to this module in production
  _processOne: processOne,
};
