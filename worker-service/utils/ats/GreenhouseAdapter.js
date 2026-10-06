const BaseAdapter = require('./BaseAdapter');

class GreenhouseAdapter extends BaseAdapter {
  constructor() {
    super('Greenhouse');
  }

  canHandle(url) {
    return url && url.includes('boards.greenhouse.io');
  }

  async apply(job, userProfile) {
    try {
      // This is a mock implementation mapping dummy data to an expected ATS payload
      // A real implementation would parse the job board URL to get the board ID and job ID,
      // then POST to https://boards-api.greenhouse.io/v1/boards/{board}/jobs/{job}/application

      const payload = {
        first_name: userProfile.name?.split(' ')[0] || '',
        last_name: userProfile.name?.split(' ').slice(1).join(' ') || '',
        email: userProfile.email,
        phone: userProfile.phone,
        resume_text: userProfile.resume?.extractedText || '',
        mapped_skills: userProfile.resume?.skills || []
      };

      // Mocking the successful POST response
      console.log(`[GreenhouseAdapter] Submitting payload for job ${job._id || job.id}:`, payload);

      // Simulate network delay
      await new Promise(resolve => setTimeout(resolve, 500));

      return {
        success: true,
        message: 'Application submitted successfully to Greenhouse API',
        payload // returning payload for testing/verification
      };
    } catch (err) {
      return {
        success: false,
        message: `Greenhouse submission failed: ${err.message}`
      };
    }
  }
}

module.exports = new GreenhouseAdapter();
