const axios = require('axios');
const Job = require('../../../models/Job');

exports.name = 'freehire';

exports.fetch = async (query, location) => {
  try {
    const url = 'https://freehire.me/api/v1/agent/jobs/search';
    const params = { q: query || 'software engineer' };
    if (location) params.location = location;
    
    const response = await axios.get(url, { params });
    if (!response.data || !response.data.jobs) return [];
    
    const processedJobs = [];
    
    for (const jobData of response.data.jobs) {
      const title = jobData.title || 'Untitled Job';
      const company = jobData.company || 'Unknown Company';
      
      let job = await Job.findOne({ title, company });
      
      if (!job) {
        job = new Job({
          title,
          company,
          location: jobData.location || location || 'Remote',
          type: jobData.job_type || 'Full Time',
          description: jobData.description || 'No description provided.',
          skills: jobData.skills || [],
          salary: jobData.salary_range || '',
          source: 'freehire',
          sourceUrl: jobData.apply_url || jobData.url || '',
          postedAt: jobData.posted_at ? new Date(jobData.posted_at) : new Date(),
        });
        await job.save();
      }
      
      processedJobs.push(job.toObject());
    }
    
    return processedJobs;
  } catch (error) {
    console.error('Freehire scraper error:', error.message);
    return [];
  }
};
