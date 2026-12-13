const mongoose = require('mongoose');
const Document = require('../models/Document');
const cloudinary = require('cloudinary').v2;
const { streamPdfResponse } = require('../utils/cloudinaryPdf');

// Upload buffer to Cloudinary and return the secure URL
const uploadToCloudinary = (buffer, publicId) => {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: 'autoapplyjob_documents',
        public_id: publicId,
        resource_type: 'raw',
        format: 'pdf', // we currently only allow pdf in middleware
      },
      (error, result) => {
        if (error) return reject(error);
        resolve(result.secure_url);
      }
    );
    stream.end(buffer);
  });
};

exports.uploadDocument = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No file uploaded or invalid file format.' });
    }

    const { name, type } = req.body;
    if (!name) {
      return res.status(400).json({ message: 'Document name is required.' });
    }

    const buffer = req.file.buffer;
    const publicId = `${req.user.id}-doc-${Date.now()}`;
    const fileUrl = await uploadToCloudinary(buffer, publicId);

    const doc = new Document({
      user: req.user.id,
      name,
      type: type || 'other',
      fileUrl
    });
    await doc.save();

    res.status(201).json(doc);
  } catch (err) {
    console.error('Document upload error:', err.message);
    res.status(500).json({ message: 'Server error uploading document' });
  }
};

exports.getDocuments = async (req, res) => {
  try {
    const docs = await Document.find({ user: req.user.id }).sort({ uploadedAt: -1 });
    res.json(docs);
  } catch (err) {
    console.error('Get documents error:', err.message);
    res.status(500).json({ message: 'Server error fetching documents' });
  }
};

exports.getDocumentFile = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid document ID' });
    }
    const doc = await Document.findOne({ _id: req.params.id, user: req.user.id }).lean();
    if (!doc || !doc.fileUrl) {
      return res.status(404).json({ message: 'Document not found' });
    }
    return await streamPdfResponse(res, doc.fileUrl, doc.name);
  } catch (err) {
    console.error('Get document file error:', err.message);
    res.status(500).json({ message: 'Server error retrieving document' });
  }
};
