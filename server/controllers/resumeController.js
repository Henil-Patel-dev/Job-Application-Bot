const Resume = require('../models/Resume');
const pdf = require('pdf-parse');
const cloudinary = require('cloudinary').v2;
const { SKILLS_LIST } = require('../utils/skillsList');

// Upload buffer to Cloudinary and return the secure URL
const uploadToCloudinary = (buffer, publicId) => {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: 'fresherradar_resumes',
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
    
    // Extract profile info via Gemini
    let extractedProfile = null;
    try {
      const { GoogleGenerativeAI } = require('@google/generative-ai');
      if (process.env.GEMINI_API_KEY) {
        const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
        const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
        const prompt = `Extract the following details from this resume text: name, email, phone, location, a short professional headline, and a short summary (about).
        Return ONLY a raw JSON object with these keys: "name", "email", "phone", "location", "headline", "about". Leave empty string if not found. Do not include markdown formatting.
        Resume text:
        ${extractedText.substring(0, 3000)}`;
        
        const result = await model.generateContent(prompt);
        let text = result.response.text().trim();
        if (text.startsWith('\`\`\`json')) text = text.substring(7);
        if (text.startsWith('\`\`\`')) text = text.substring(3);
        if (text.endsWith('\`\`\`')) text = text.substring(0, text.length - 3);
        
        extractedProfile = JSON.parse(text);
      }
    } catch (parseErr) {
      console.error('Failed to parse profile info from resume:', parseErr);
    }

    const existing = await Resume.findOne({ user: req.user.id });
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
    const resume = await Resume.findOne({ user: req.user.id });
    res.json(resume || {});
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
};
