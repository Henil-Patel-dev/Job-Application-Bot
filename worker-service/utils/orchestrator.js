const atsRegistry = require('./ats/index');
// Mocks for models since worker-service isn't sharing the exact server models path in this demo
// In reality, it would require the shared model.
const mongoose = require('mongoose');
const Application = mongoose.model('Application', new mongoose.Schema({ status: String, jobId: { type: mongoose.Schema.Types.ObjectId, ref: 'Job' }, userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' } }, { strict: false }));
const User = mongoose.model('User', new mongoose.Schema({ automationMode: String, profile: Object }, { strict: false }));

async function processPendingApplications() {
  console.log('[Orchestrator] Polling for pending applications...');
  
  try {
    // Find pending applications
    const pendingApps = await Application.find({ status: 'pending' }).populate('jobId').populate('userId').limit(10);
    
    if (pendingApps.length === 0) {
      console.log('[Orchestrator] No pending applications found.');
      return;
    }

    for (const app of pendingApps) {
      console.log(`[Orchestrator] Processing application ${app._id} for Job ${app.jobId?._id}`);
      
      const job = app.jobId;
      const user = app.userId;
      if (!job || !user) {
        console.error(`[Orchestrator] Invalid app ${app._id} missing job or user.`);
        continue;
      }

      const url = job.sourceUrl || '';
      const adapter = atsRegistry.getAdapterForUrl(url);

      if (adapter) {
        console.log(`[Orchestrator] Job matches open platform. Routing to ATS Adapter (${adapter.platformName}).`);
        
        if (user.automationMode === 'semi-auto') {
          console.log(`[Orchestrator] User is in semi-auto mode. Stopping before submit for ATS.`);
          app.status = 'manual_action_required';
          await app.save();
          continue;
        }

        // Fully auto
        const result = await adapter.apply(job, user.profile || {});
        if (result.success) {
          app.status = 'applied';
        } else {
          app.status = 'failed';
        }
        await app.save();
        console.log(`[Orchestrator] ATS Adapter result: ${result.message}`);
      } else {
        console.log(`[Orchestrator] Closed platform detected. Routing to Playwright worker.`);
        // For MVP, we mock the playwright execution logic here.
        // In reality, this would use a11yExtractor + geminiMapper + formFiller.

        if (user.automationMode === 'semi-auto') {
          console.log(`[Orchestrator] User is in semi-auto mode. Stopping before submit for Playwright.`);
          app.status = 'manual_action_required';
          await app.save();
          continue;
        }

        // Fully auto simulation
        console.log('[Orchestrator] Simulating Playwright filling form...');
        await new Promise(r => setTimeout(r, 1000));
        app.status = 'applied';
        await app.save();
        console.log('[Orchestrator] Playwright application submitted.');
      }
    }
  } catch (err) {
    console.error('[Orchestrator] Error processing applications:', err.message);
  }
}

module.exports = {
  processPendingApplications
};
