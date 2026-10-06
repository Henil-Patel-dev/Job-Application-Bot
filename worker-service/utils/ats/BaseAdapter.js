class BaseAdapter {
  constructor(platformName) {
    this.platformName = platformName;
  }

  /**
   * Matches the job URL to determine if this adapter can handle it.
   * @param {string} url
   * @returns {boolean}
   */
  canHandle(url) {
    throw new Error('canHandle must be implemented by subclass');
  }

  /**
   * Submits the application directly to the ATS endpoint.
   * @param {Object} job - The job document
   * @param {Object} userProfile - The user's profile and resume data
   * @returns {Promise<Object>} { success: boolean, message: string }
   */
  async apply(job, userProfile) {
    throw new Error('apply must be implemented by subclass');
  }
}

module.exports = BaseAdapter;
