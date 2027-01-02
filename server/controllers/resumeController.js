const mongoose = require('mongoose');
const Resume = require('../models/Resume');
const pdf = require('pdf-parse');
const cloudinary = require('cloudinary').v2;
const { SKILLS_LIST } = require('../utils/skillsList');
const { streamPdfResponse } = require('../utils/cloudinaryPdf');

// Upload buffer to Cloudinary and return the secure URL
const uploadToCloudinary = (buffer, publicId) => {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: 'autoapplyjob_resumes',
        public_id: publicId,
        resource_type: 'raw',
        format: 'pdf',
      },
      (error, result) => {
        if (error) return reject(error);
        resolve(result.secure_url);
      }
    );
    stream.end(buffer);
  });
};

exports.createResume = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No file uploaded or invalid file format.' });
    }

    const buffer = req.file.buffer;

    // Parse PDF from in-memory buffer (before any transformation)
    const data = await pdf(buffer);
    const extractedText = data.text;

    const extractedTextLower = extractedText.toLowerCase();
    const skills = SKILLS_LIST.filter(skill =>
      extractedTextLower.includes(skill.toLowerCase())
    );

    // Upload raw buffer to Cloudinary
    const publicId = `${req.user.id}-${Date.now()}`;
    const fileUrl = await uploadToCloudinary(buffer, publicId);

    const updateData = {
      fileUrl,
      extractedText,
      skills,
      uploadedAt: new Date()
    };
    
    // Extract profile info via Gemini (bounded timeout) in parallel with Resume lookup
    const extractProfilePromise = (async () => {
      try {
        const { GoogleGenAI } = require('@google/genai');
        if (!process.env.GEMINI_API_KEY) return null;
        const genai = new GoogleGenAI({});
        const prompt = `Extract the following details from this resume text: name, email, phone, location, a short professional headline, and a short summary (about).
        Return ONLY a raw JSON object with these keys: "name", "email", "phone", "location", "headline", "about". Leave empty string if not found. Do not include markdown formatting.
        Resume text:
        ${extractedText.substring(0, 3000)}`;
        const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error('Gemini timeout')), 6000));
        const result = await Promise.race([
          genai.models.generateContent({ model: 'gemini-3.5-flash-lite', contents: prompt }),
          timeout
        ]);
        let text = result.text.trim();
        if (text.startsWith('```json')) text = text.substring(7);
        if (text.startsWith('```')) text = text.substring(3);
        if (text.endsWith('```')) text = text.substring(0, text.length - 3);
        return JSON.parse(text);
      } catch (parseErr) {
        console.error('Failed to parse profile info from resume:', parseErr.message);
        return null;
      }
    })();

    const [extractedProfile, existing] = await Promise.all([
      extractProfilePromise,
      Resume.findOne({ user: req.user.id })
    ]);
    let finalResume;
    if (existing) {
      Object.assign(existing, updateData);
      await existing.save();
      finalResume = existing;
    } else {
      const resume = new Resume({ user: req.user.id, ...updateData });
      await resume.save();
      finalResume = resume;
    }
    
    res.status(201).json({ ...finalResume.toObject(), extractedProfile });
  } catch (err) {
    console.error('Resume upload error:', err.message);
    res.status(500).json({ message: 'Server error parsing resume' });
  }
};

exports.getMyResume = async (req, res) => {
  try {
    const resume = await Resume.findOne({ user: req.user.id }).lean();
    res.json(resume || {});
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
};

exports.getResumeFile = async (req, res) => {
  try {
    const resume = await Resume.findOne({ user: req.user.id }).lean();
    if (!resume || !resume.fileUrl) {
      return res.status(404).json({ message: 'Resume not found' });
    }
    return await streamPdfResponse(res, resume.fileUrl, 'resume.pdf');
  } catch (err) {
    console.error('Get resume file error:', err.message);
    res.status(500).json({ message: 'Server error retrieving resume' });
  }
};

exports.getResumeFileInternal = async (req, res) => {
  try {
    const secret = req.headers['x-worker-secret'];
    if (!secret || secret !== process.env.WORKER_SECRET) {
      return res.status(403).json({ message: 'Forbidden' });
    }
    if (!mongoose.isValidObjectId(req.params.userId)) {
      return res.status(400).json({ message: 'Invalid user ID' });
    }
    const resume = await Resume.findOne({ user: req.params.userId }).lean();
    if (!resume || !resume.fileUrl) {
      return res.status(404).json({ message: 'Resume not found' });
    }
    return await streamPdfResponse(res, resume.fileUrl, 'resume.pdf');
  } catch (err) {
    console.error('Internal resume file error:', err.message);
    res.status(500).json({ message: 'Server error retrieving resume' });
  }
};

exports.updateResumeSkills = async (req, res) => {
  try {
    const raw = Array.isArray(req.body?.skills) ? req.body.skills : [];
    const skills = [...new Set(raw.map((s) => String(s || '').trim()).filter(Boolean))].slice(0, 60);
    const resume = await Resume.findOneAndUpdate(
      { user: req.user.id },
      { $set: { skills } },
      { new: true }
    );
    if (!resume) return res.status(404).json({ message: 'Upload a resume first.' });
    res.json(resume);
  } catch (err) {
    console.error('Update resume skills error:', err.message);
    res.status(500).json({ message: 'Failed to update skills.' });
  }
};
