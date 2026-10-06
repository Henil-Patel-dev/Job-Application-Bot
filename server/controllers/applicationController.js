const Application = require('../models/Application');
const Job         = require('../models/Job');
const Resume      = require('../models/Resume');
const { scoreApplication } = require('../utils/score');
const { ask } = require('../adapters/geminiAdapter');


exports.createApplication = async (req, res) => {
  try {
    const { jobId } = req.body;

    const job = await Job.findById(jobId);
    if (!job) return res.status(404).json({ message: 'Job not found' });

    const existing = await Application.findOne({ user: req.user.id, job: jobId });
    if (existing) return res.status(400).json({ message: 'Already applied' });

    const resume = await Resume.findOne({ user: req.user.id });
    
    let matchScore = null;
    let scoreRationale = '';
    
    if (resume) {
      const finalResult = await scoreApplication(resume, job);
      matchScore = finalResult.score;
      if (finalResult.rationale) {
        scoreRationale = finalResult.rationale;
      }
    }

    const application = new Application({
      user: req.user.id,
      job:  jobId,
      matchScore,
      scoreRationale
    });
    await application.save();
    res.status(201).json(application);
  } catch (err) {
    if (err.name === 'ValidationError') {
      return res.status(400).json({ message: err.message });
    }
    res.status(500).json({ message: 'Server error' });
  }
};

exports.getMyApplications = async (req, res) => {
  try {
    const applications = await Application
      .find({ user: req.user.id })
      .populate('job', 'title company location type salary skills')
      .sort({ appliedAt: -1 });
    res.json(applications);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
};

exports.getApplicationById = async (req, res) => {
  try {
    const application = await Application
      .findOne({ _id: req.params.id, user: req.user.id })
      .populate('job', 'title company location type salary skills description');
    if (!application) return res.status(404).json({ message: 'Application not found' });
    res.json(application);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
};

exports.generateCoverLetter = async (req, res) => {
  try {
    const { jobId, tone } = req.body;
    
    const job = await Job.findById(jobId);
    if (!job) return res.status(404).json({ message: 'Job not found' });
    
    const resume = await Resume.findOne({ user: req.user.id });
    const skills = (resume && resume.skills && resume.skills.length > 0) ? resume.skills.join(', ') : 'varied skills';

    const User = require('../models/User');
    const userData = await User.findById(req.user.id);
    const name = userData ? userData.name : 'Applicant';
    
    const prompt = `You are writing a professional cover letter.
Candidate name: ${name}
Target role: ${job.title} at ${job.company}
Candidate skills: ${skills}
Job requirements: ${job.description ? job.description.substring(0, 2000) : 'Not specified'}
Tone: ${tone || 'Professional'}

Rules: 
- Factual only.
- Keep it to one page.
- Do not use filler phrases like "I am excited to apply" or "team player".
- Be specific about how the candidate's skills match the job requirements.
- Output ONLY the cover letter text, no preamble or markdown formatting.`;

    const letter = await ask(prompt);
    res.json({ coverLetter: letter });
  } catch (err) {
    console.error("Cover Letter Gen Error:", err);
    if (err.message && err.message.includes('GEMINI_API_KEY')) {
      return res.status(500).json({ message: 'Gemini API key not configured.' });
    }
    res.status(500).json({ message: 'Server error' });
  }
};


exports.runAutoApply = async (req, res) => {
  try {
    const { executeAutoApply } = require('../services/autoApplyService');
    const { appliedCount } = await executeAutoApply(req.user.id);
    
    res.json({ message: `Successfully simulated auto-application to ${appliedCount} jobs.` });
  } catch (err) {
    if (err.message === 'Auto apply is not active.') {
      return res.status(400).json({ message: err.message });
    }
    console.error("Auto Apply Error:", err);
    res.status(500).json({ message: 'Server error' });
  }
};

exports.recordOutcome = async (req, res) => {
  try {
    const { status, outcomeNote } = req.body;
    
    if (!['offer', 'rejected', 'no response'].includes(status)) {
      return res.status(400).json({ message: 'Invalid final status' });
    }
    
    const application = await Application.findOneAndUpdate(
      { _id: req.params.id, user: req.user.id },
      { 
        status, 
        outcomeNote, 
        outcomeAt: new Date() 
      },
      { new: true }
    ).populate('job', 'title company location type salary skills description');
    
    if (!application) return res.status(404).json({ message: 'Application not found' });
    
    res.json(application);
  } catch (err) {
    console.error("Record Outcome Error:", err);
    res.status(500).json({ message: 'Server error' });
  }
};

exports.generateInterviewPrep = async (req, res) => {
  try {
    const application = await Application.findOne({ _id: req.params.id, user: req.user.id }).populate('job');
    if (!application) return res.status(404).json({ message: 'Application not found' });
    
    const job = application.job;
    
    const prompt = `Given this job description, generate 8 likely interview questions (mix of technical and behavioral) with brief guidance on how to answer each.
Role: ${job.title} at ${job.company}
Key skills required: ${job.skills.join(', ')}
Description: ${job.description ? job.description.substring(0, 2000) : 'Not specified'}

Format the response as a JSON array of objects, with each object having "question" and "guidance" string properties. Do not output markdown code blocks around the JSON, just the raw JSON array.`;

    const text = await ask(prompt);
    
    let questions;
    try {
      questions = JSON.parse(text);
    } catch {
      return res.status(502).json({ message: 'AI returned an invalid response. Please try again.' });
    }
    
    res.json({ questions });
  } catch (err) {
    if (err.message && err.message.includes('GEMINI_API_KEY')) {
      return res.status(500).json({ message: 'Gemini API key not configured.' });
    }
    console.error("Interview Prep Gen Error:", err);
    res.status(500).json({ message: 'Server error' });
  }
};

